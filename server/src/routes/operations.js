import { Router } from "express";
import { randomUUID } from "node:crypto";
import { rateLimit } from "express-rate-limit";
import multer from "multer";
import mongoose from "mongoose";
import AuditLog from "../models/AuditLog.js";
import Batch from "../models/Batch.js";
import Enquiry from "../models/Enquiry.js";
import Medicine from "../models/Medicine.js";
import Pharmacy from "../models/Pharmacy.js";
import Prescription from "../models/Prescription.js";
import PrivateDocument from "../models/PrivateDocument.js";
import Purchase from "../models/Purchase.js";
import Return from "../models/Return.js";
import Sale from "../models/Sale.js";
import Supplier from "../models/Supplier.js";
import User from "../models/User.js";
import { allowRoles, pharmacyScope, requireAuth } from "../middleware/auth.js";
import { recordAudit } from "../services/audit.js";
import { deletePrivateFile, isAllowedFile, readPrivateFile, savePrivateFile } from "../services/privateFiles.js";
import { deleteProductImage, isAllowedProductImage, saveProductImage } from "../services/productImages.js";

const router = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (_request, file, callback) => {
    if (!["application/pdf", "image/jpeg", "image/png"].includes(file.mimetype)) {
      return callback(null, false);
    }
    callback(null, true);
  },
});
const uploadLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 20,
  standardHeaders: "draft-7",
  legacyHeaders: false,
});
const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 3 * 1024 * 1024, files: 1 },
  fileFilter: (_request, file, callback) => {
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.mimetype)) {
      const error = new Error("Upload a JPEG, PNG, or WebP medicine image.");
      error.status = 400;
      return callback(error);
    }
    callback(null, true);
  },
});
const staffRoles = ["admin", "manager", "pharmacist", "staff"];
const inventoryRoles = ["admin", "manager", "pharmacist", "staff"];
const productTypes = ["medicine", "store_product"];
const productCategories = [
  "Pain relief", "Cold & cough", "Allergy relief", "Digestive care", "Vitamins & supplements",
  "Oral rehydration", "Skin care", "First aid", "Medical devices", "Wound care", "Personal care",
  "Baby care", "Hygiene", "Wellness", "Other",
];

router.use(requireAuth);

router.get("/dashboard", allowRoles(...staffRoles), wrap(async (request, response) => {
  if (request.query.pharmacyId && !mongoose.isValidObjectId(request.query.pharmacyId)) {
    return response.status(400).json({ error: "Invalid pharmacy id." });
  }
  const pharmacyId = pharmacyScope(request, request.query.pharmacyId);
  if (request.user.role !== "admin" && !pharmacyId) return response.status(403).json({ error: "Your account is not assigned to a pharmacy." });
  const filter = await activePharmacyFilter(pharmacyId || "all");
  const medicineFilter = { ...filter, isActive: true, isDraft: { $ne: true } };
  const adminInsightsPromise = request.user.role === "admin"
    ? Promise.all([
      Sale.find(filter)
        .populate("customer", "name email")
        .populate("recordedBy", "name email")
        .sort({ createdAt: -1 })
        .limit(10)
        .lean(),
      Medicine.find(filter)
        .populate("createdBy", "name email")
        .select("name manufacturer category price createdBy createdAt isActive")
        .sort({ createdAt: -1 })
        .limit(10)
        .lean(),
      Medicine.find({ ...medicineFilter, searchCount: { $gt: 0 } })
        .select("name category searchCount")
        .sort({ searchCount: -1, name: 1 })
        .limit(10)
        .lean(),
    ])
    : Promise.resolve(null);
  const [
    pharmacyCount, medicineCount, lowStockCount, expiringCount, enquiryCount,
    prescriptionCount, saleSummary, adminInsights,
  ] = await Promise.all([
    pharmacyId ? Promise.resolve(1) : Pharmacy.countDocuments({ isActive: true }),
    Medicine.countDocuments(medicineFilter),
    Medicine.countDocuments({ ...medicineFilter, stock: { $lte: 5 } }),
    Batch.countDocuments({ ...filter, quantity: { $gt: 0 }, expiryDate: { $gte: new Date(), $lte: daysFromNow(90) } }),
    Enquiry.countDocuments({ ...filter, status: { $in: ["new", "in_progress"] } }),
    Prescription.countDocuments({ ...filter, status: "pending" }),
    Sale.aggregate([
      { $match: { ...filter, status: "completed", createdAt: { $gte: startOfToday() } } },
      { $group: { _id: null, total: { $sum: "$total" }, count: { $sum: 1 } } },
    ]),
    adminInsightsPromise,
  ]);
  response.json({
    data: {
      pharmacies: pharmacyCount,
      medicines: medicineCount,
      lowStock: lowStockCount,
      expiringBatches: expiringCount,
      openEnquiries: enquiryCount,
      pendingPrescriptions: prescriptionCount,
      todaysSales: saleSummary[0]?.total || 0,
      todaysInvoices: saleSummary[0]?.count || 0,
      ...(adminInsights ? {
        latestSales: adminInsights[0],
        recentMedicines: adminInsights[1],
        mostSearched: adminInsights[2],
      } : {}),
    },
  });
}));

router.get("/pharmacies", allowRoles("admin"), wrap(async (_request, response) => {
  const data = await Pharmacy.find({ isActive: true })
    .select("name city area address latitude longitude pharmacistName licenseNumber licenseDocument phone email about")
    .populate({ path: "licenseDocument", select: "originalName contentType" })
    .sort({ createdAt: 1 })
    .limit(1)
    .lean();
  response.json({ data });
}));

router.post("/pharmacies", allowRoles("admin"), wrap(async (request, response) => {
  const profile = request.body || {};
  const { name } = profile;
  if (typeof name !== "string" || name.trim().length < 2 || name.length > 150) {
    return response.status(400).json({ error: "Enter a shop name with at least two characters." });
  }
  if (typeof profile.licenseNumber !== "string" || !profile.licenseNumber.trim() ||
      typeof profile.address !== "string" || !profile.address.trim()) {
    return response.status(400).json({ error: "Enter the pharmacy licence number and full address." });
  }
  if (await Pharmacy.exists({ isActive: true })) {
    return response.status(409).json({ error: "This account can manage one active pharmacy only." });
  }
  const profileError = validatePharmacyProfile(profile, { requireLocation: true });
  if (profileError) return response.status(400).json({ error: profileError });
  const pharmacy = await Pharmacy.create({
    slug: "pharmaconnect-main-shop",
    name: name.trim(),
    ...pickPharmacyProfile(profile),
  });
  await recordAudit({ actor: request.user.id, pharmacy: pharmacy.id, action: "pharmacy.created", entity: "Pharmacy", entityId: pharmacy.id });
  response.status(201).json({ data: pharmacy });
}));

router.get("/my-pharmacy", allowRoles(...staffRoles), wrap(async (request, response) => {
  const scope = requirePharmacy(request, response, request.query.pharmacyId);
  if (!scope) return;
  const filter = scope === "all" ? { isActive: true } : { _id: scope, isActive: true };
  const data = await Pharmacy.find(filter)
    .select("name city area address latitude longitude pharmacistName licenseNumber licenseDocument phone email about")
    .populate({ path: "licenseDocument", select: "originalName contentType" })
    .sort({ name: 1 })
    .lean();
  response.json({ data });
}));

router.patch("/pharmacies/:id/profile", allowRoles("admin", "manager"), wrap(async (request, response) => {
  if (!mongoose.isValidObjectId(request.params.id)) return response.status(400).json({ error: "Invalid pharmacy id." });
  const pharmacy = await Pharmacy.findById(request.params.id);
  if (!pharmacy) return response.status(404).json({ error: "Pharmacy not found." });
  if (!canAccessPharmacy(request, pharmacy.id)) return response.status(403).json({ error: "You cannot manage this pharmacy." });
  const profileError = validatePharmacyProfile(request.body || {}, { requireLocation: true });
  if (profileError) return response.status(400).json({ error: profileError });
  for (const [field, value] of Object.entries(pickPharmacyProfile(request.body || {}))) {
    if (request.body?.[field] !== undefined) {
      pharmacy[field] = value;
    }
  }
  await pharmacy.save();
  await recordAudit({ actor: request.user.id, pharmacy: pharmacy.id, action: "pharmacy.profile_updated", entity: "Pharmacy", entityId: pharmacy.id });
  response.json({ data: pharmacy });
}));

router.get("/inventory", allowRoles(...staffRoles), wrap(async (request, response) => {
  const scope = requirePharmacy(request, response, request.query.pharmacyId);
  if (!scope) return;
  const filter = { ...(await activePharmacyFilter(scope)), isActive: true };
  const data = await Medicine.find(filter)
    .populate({ path: "pharmacy", select: "name city area" })
    .populate({ path: "createdBy", select: "name" })
    .select("sku name genericName manufacturer productType category strength price stock expiryDate usesSimpleInventory isCommon createdBy requiresPrescription pharmacy isDraft updatedAt")
    .select("+imageStorageKey")
    .sort({ name: 1 })
    .lean();
  const legacyIds = data.filter((medicine) => !medicine.usesSimpleInventory).map((medicine) => medicine._id);
  const batches = legacyIds.length
    ? await Batch.find({ medicine: { $in: legacyIds }, quantity: { $gt: 0 } })
      .select("medicine expiryDate quantity")
      .sort({ expiryDate: 1 })
      .lean()
    : [];
  const summaries = new Map();
  const now = new Date();
  for (const batch of batches) {
    const key = batch.medicine.toString();
    const summary = summaries.get(key) || { quantity: 0, nextExpiry: null, firstExpired: null };
    if (batch.expiryDate > now) {
      summary.quantity += batch.quantity;
      summary.nextExpiry ||= batch.expiryDate;
    } else {
      summary.firstExpired ||= batch.expiryDate;
    }
    summaries.set(key, summary);
  }
  response.json({ data: data.map(({ imageStorageKey, usesSimpleInventory, ...medicine }) => {
    const summary = summaries.get(medicine._id.toString());
    return {
      ...medicine,
      stock: usesSimpleInventory ? medicine.stock : summary?.quantity || 0,
      expiryDate: usesSimpleInventory ? medicine.expiryDate : summary?.nextExpiry || summary?.firstExpired || null,
      imageUrl: imageStorageKey ? `/api/medicines/${medicine._id}/image` : null,
    };
  }) });
}));

router.post("/medicines", allowRoles("admin", "manager"), uploadLimiter, imageUpload.single("image"), wrap(async (request, response) => {
  const input = request.body || {};
  const scope = requirePharmacy(request, response, input.pharmacyId);
  if (!scope) return;
  if (scope === "all" || !validMedicine(input) || !validSimpleInventoryInput(input) ||
      (input.requiresPrescription !== undefined && typeof input.requiresPrescription !== "boolean" && !["true", "false"].includes(input.requiresPrescription)) ||
      (input.isCommon !== undefined && typeof input.isCommon !== "boolean" && !["true", "false"].includes(input.isCommon))) {
    return response.status(400).json({ error: "Check medicine details, quantity, expiry date, and pharmacy selection." });
  }
  if (!(await Pharmacy.exists({ _id: scope, isActive: true }))) return response.status(404).json({ error: "Pharmacy not found." });
  let imageStorageKey = null;
  if (request.file) {
    if (!isAllowedProductImage(request.file.buffer, request.file.mimetype)) {
      return response.status(400).json({ error: "The medicine image is not a valid JPEG, PNG, or WebP file." });
    }
    imageStorageKey = await saveProductImage(request.file.buffer, request.file.mimetype);
  }
  const name = input.name?.trim() || "";
  const hasPrice = input.price !== undefined && input.price !== null && String(input.price).trim() !== "";
  let medicine;
  try {
    medicine = await Medicine.create({
      sku: input.sku?.trim() || `PC-${randomUUID().replaceAll("-", "").toUpperCase()}`,
      pharmacy: scope,
      createdBy: request.user.id,
      name,
      genericName: input.genericName?.trim() || "Not specified",
      manufacturer: input.manufacturer?.trim() || "Not specified",
      productType: input.productType || "medicine",
      category: input.category || "Other",
      strength: input.strength?.trim() || "Not specified",
      price: hasPrice ? Number(input.price) : null,
      stock: input.quantity === undefined || input.quantity === "" ? 0 : Number(input.quantity),
      expiryDate: input.expiryDate ? new Date(input.expiryDate) : null,
      usesSimpleInventory: true,
      isDraft: !name || !hasPrice,
      imageStorageKey,
      isCommon: input.isCommon === true || input.isCommon === "true",
      requiresPrescription: input.requiresPrescription === true || input.requiresPrescription === "true",
    });
  } catch (error) {
    if (imageStorageKey) await deleteProductImage(imageStorageKey);
    throw error;
  }
  await recordAudit({ actor: request.user.id, pharmacy: scope, action: "medicine.created", entity: "Medicine", entityId: medicine.id });
  const data = medicine.toObject();
  delete data.imageStorageKey;
  data.imageUrl = imageStorageKey ? `/api/medicines/${medicine.id}/image` : null;
  response.status(201).json({ data });
}));

router.patch("/medicines/:id", allowRoles("admin", "manager"), wrap(async (request, response) => {
  if (!mongoose.isValidObjectId(request.params.id)) return response.status(400).json({ error: "Invalid medicine id." });
  const medicine = await Medicine.findById(request.params.id);
  if (!medicine) return response.status(404).json({ error: "Medicine not found." });
  if (!canAccessPharmacy(request, medicine.pharmacy)) return response.status(403).json({ error: "You cannot manage this pharmacy's inventory." });
  if (
    (request.body?.requiresPrescription !== undefined && typeof request.body.requiresPrescription !== "boolean") ||
    (request.body?.isCommon !== undefined && typeof request.body.isCommon !== "boolean") ||
    (request.body?.isActive !== undefined && typeof request.body.isActive !== "boolean")
  ) return response.status(400).json({ error: "Prescription and active flags must be true or false." });
  const allowedFields = ["name", "genericName", "manufacturer", "productType", "category", "strength", "price", "stock", "expiryDate", "isCommon", "requiresPrescription", "isActive"];
  for (const field of allowedFields) {
    if (request.body?.[field] !== undefined) medicine[field] = request.body[field];
  }
  if (request.body?.stock !== undefined || request.body?.expiryDate !== undefined) medicine.usesSimpleInventory = true;
  if (!validUpdatedMedicine(medicine)) return response.status(400).json({ error: "Medicine name, company, price, quantity, or expiry date is invalid." });
  medicine.isDraft = !medicine.name.trim() || medicine.price === null;
  await medicine.save();
  await recordAudit({ actor: request.user.id, pharmacy: medicine.pharmacy, action: "medicine.updated", entity: "Medicine", entityId: medicine.id });
  response.json({ data: medicine });
}));

router.delete("/medicines/:id", allowRoles("admin", "manager"), wrap(async (request, response) => {
  if (!mongoose.isValidObjectId(request.params.id)) return response.status(400).json({ error: "Invalid medicine id." });
  const medicine = await Medicine.findById(request.params.id);
  if (!medicine) return response.status(404).json({ error: "Medicine not found." });
  if (!canAccessPharmacy(request, medicine.pharmacy)) return response.status(403).json({ error: "You cannot manage this pharmacy's inventory." });
  if (medicine.isActive) {
    medicine.isActive = false;
    await medicine.save();
    await recordAudit({ actor: request.user.id, pharmacy: medicine.pharmacy, action: "medicine.deactivated", entity: "Medicine", entityId: medicine.id });
  }
  response.status(204).end();
}));

router.get("/batches", allowRoles(...staffRoles), wrap(async (request, response) => {
  const scope = requirePharmacy(request, response, request.query.pharmacyId);
  if (!scope) return;
  const filter = await activePharmacyFilter(scope);
  const data = await Batch.find(filter)
    .populate({ path: "medicine", select: "name sku" })
    .populate({ path: "supplier", select: "name" })
    .sort({ expiryDate: 1 })
    .limit(500)
    .lean();
  response.json({ data });
}));

router.post("/batches", allowRoles(...inventoryRoles), wrap(async (request, response) => {
  const { medicineId, batchNumber, expiryDate, quantity, purchasePrice, supplierId, pharmacyId } = request.body || {};
  const scope = requirePharmacy(request, response, pharmacyId);
  if (!scope) return;
  if (
    scope === "all" || !mongoose.isValidObjectId(medicineId) ||
    !validBatchInput(batchNumber, expiryDate, quantity, purchasePrice) ||
    (supplierId && !mongoose.isValidObjectId(supplierId))
  ) return response.status(400).json({ error: "Provide valid medicine, batch, expiry, quantity, and cost details." });
  const medicine = await Medicine.findOne({ _id: medicineId, pharmacy: scope, isActive: true, isDraft: { $ne: true } });
  if (!medicine) return response.status(404).json({ error: "Medicine not found in your pharmacy." });
  const supplier = supplierId ? await Supplier.findOne({ _id: supplierId, pharmacy: scope, isActive: true }) : null;
  if (supplierId && !supplier) return response.status(404).json({ error: "Supplier not found in your pharmacy." });
  const batch = await Batch.findOneAndUpdate(
    { medicine: medicine.id, pharmacy: scope, batchNumber: batchNumber.trim() },
    { $inc: { quantity: Number(quantity) }, $set: { expiryDate: new Date(expiryDate), purchasePrice: Number(purchasePrice), supplier: supplier?.id || null } },
    { upsert: true, returnDocument: "after", runValidators: true, setDefaultsOnInsert: true },
  );
  await Medicine.updateOne({ _id: medicine.id, pharmacy: scope }, { $inc: { stock: Number(quantity) } });
  await recordAudit({ actor: request.user.id, pharmacy: scope, action: "inventory.batch_received", entity: "Batch", entityId: batch.id, details: { quantity: Number(quantity) } });
  response.status(201).json({ data: batch });
}));

router.get("/suppliers", allowRoles(...staffRoles), wrap(async (request, response) => {
  const scope = requirePharmacy(request, response, request.query.pharmacyId);
  if (!scope) return;
  const filter = { ...(await activePharmacyFilter(scope)), isActive: true };
  response.json({ data: await Supplier.find(filter).sort({ name: 1 }).lean() });
}));

router.post("/suppliers", allowRoles("admin", "manager"), wrap(async (request, response) => {
  const { pharmacyId, name, email = "", phone = "" } = request.body || {};
  const scope = requirePharmacy(request, response, pharmacyId);
  if (!scope) return;
  if (scope === "all" || typeof name !== "string" || name.trim().length < 2 || name.length > 150 ||
      typeof email !== "string" || email.length > 254 || (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) ||
      typeof phone !== "string" || phone.length > 40) {
    return response.status(400).json({ error: "Provide a supplier name and pharmacy." });
  }
  if (!(await Pharmacy.exists({ _id: scope, isActive: true }))) return response.status(404).json({ error: "Pharmacy not found." });
  const supplier = await Supplier.create({ pharmacy: scope, name: name.trim(), email, phone });
  await recordAudit({ actor: request.user.id, pharmacy: scope, action: "supplier.created", entity: "Supplier", entityId: supplier.id });
  response.status(201).json({ data: supplier });
}));

router.get("/purchases", allowRoles(...staffRoles), wrap(async (request, response) => {
  const scope = requirePharmacy(request, response, request.query.pharmacyId);
  if (!scope) return;
  const filter = await activePharmacyFilter(scope);
  const data = await Purchase.find(filter)
    .populate({ path: "supplier", select: "name" })
    .populate({ path: "lines.medicine", select: "name sku" })
    .sort({ receivedAt: -1 })
    .limit(200)
    .lean();
  response.json({ data });
}));

router.post("/purchases", allowRoles(...inventoryRoles), wrap(async (request, response) => {
  const { pharmacyId, supplierId, reference, lines } = request.body || {};
  const scope = requirePharmacy(request, response, pharmacyId);
  if (!scope) return;
  if (scope === "all" || !mongoose.isValidObjectId(supplierId) || typeof reference !== "string" || !reference.trim() || !Array.isArray(lines) || lines.length < 1 || lines.length > 100) {
    return response.status(400).json({ error: "Provide a pharmacy, supplier, purchase reference, and 1-100 purchase lines." });
  }
  const supplier = await Supplier.findOne({ _id: supplierId, pharmacy: scope, isActive: true });
  if (!supplier) return response.status(404).json({ error: "Supplier not found in this pharmacy." });
  const prepared = [];
  for (const line of lines) {
    if (!mongoose.isValidObjectId(line.medicineId) || !validBatchInput(line.batchNumber, line.expiryDate, line.quantity, line.unitCost)) {
      return response.status(400).json({ error: "A purchase line has invalid medicine, batch, expiry, quantity, or cost." });
    }
    const medicine = await Medicine.findOne({ _id: line.medicineId, pharmacy: scope, isActive: true, isDraft: { $ne: true } });
    if (!medicine) return response.status(404).json({ error: "A purchase medicine does not belong to this pharmacy." });
    prepared.push({ medicine, line });
  }
  const total = prepared.reduce((sum, { line }) => sum + Number(line.quantity) * Number(line.unitCost), 0);
  const purchase = await Purchase.create({
    pharmacy: scope,
    supplier: supplier.id,
    reference: reference.trim(),
    total,
    recordedBy: request.user.id,
    lines: prepared.map(({ medicine, line }) => ({
      medicine: medicine.id,
      batchNumber: line.batchNumber.trim(),
      expiryDate: new Date(line.expiryDate),
      quantity: Number(line.quantity),
      unitCost: Number(line.unitCost),
    })),
  });
  for (const { medicine, line } of prepared) {
    await Batch.findOneAndUpdate(
      { medicine: medicine.id, pharmacy: scope, batchNumber: line.batchNumber.trim() },
      { $inc: { quantity: Number(line.quantity) }, $set: { expiryDate: new Date(line.expiryDate), purchasePrice: Number(line.unitCost), supplier: supplier.id } },
      { upsert: true, returnDocument: "after", runValidators: true, setDefaultsOnInsert: true },
    );
    await Medicine.updateOne({ _id: medicine.id, pharmacy: scope }, { $inc: { stock: Number(line.quantity) } });
  }
  await recordAudit({ actor: request.user.id, pharmacy: scope, action: "purchase.received", entity: "Purchase", entityId: purchase.id, details: { total } });
  response.status(201).json({ data: purchase });
}));

router.get("/enquiries", allowRoles(...staffRoles), wrap(async (request, response) => {
  const scope = requirePharmacy(request, response, request.query.pharmacyId);
  if (!scope) return;
  const filter = await activePharmacyFilter(scope);
  response.json({ data: await Enquiry.find(filter).sort({ createdAt: -1 }).limit(200).lean() });
}));

router.patch("/enquiries/:id", allowRoles(...staffRoles), wrap(async (request, response) => {
  if (!mongoose.isValidObjectId(request.params.id) || !["new", "in_progress", "resolved"].includes(request.body?.status)) {
    return response.status(400).json({ error: "Provide a valid enquiry id and status." });
  }
  const enquiry = await Enquiry.findById(request.params.id);
  if (!enquiry) return response.status(404).json({ error: "Enquiry not found." });
  if (!canAccessPharmacy(request, enquiry.pharmacy)) return response.status(403).json({ error: "You cannot manage this enquiry." });
  enquiry.status = request.body.status;
  await enquiry.save();
  await recordAudit({ actor: request.user.id, pharmacy: enquiry.pharmacy, action: "enquiry.status_changed", entity: "Enquiry", entityId: enquiry.id, details: { status: enquiry.status } });
  response.json({ data: enquiry });
}));

router.post("/prescriptions", allowRoles("customer"), uploadLimiter, upload.single("file"), wrap(async (request, response) => {
  if (!request.file || !isAllowedFile(request.file.buffer, request.file.mimetype)) {
    return response.status(400).json({ error: "Upload a valid PDF, JPEG, or PNG prescription document." });
  }
  if (!mongoose.isValidObjectId(request.body?.pharmacyId)) return response.status(400).json({ error: "Select a valid pharmacy." });
  const pharmacy = await Pharmacy.findOne({ _id: request.body.pharmacyId, isActive: true });
  if (!pharmacy) return response.status(404).json({ error: "Pharmacy not found." });
  const storageKey = await savePrivateFile(request.file.buffer);
  let document;
  let prescription;
  try {
    document = await PrivateDocument.create({
      storageKey,
      originalName: safeFilename(request.file.originalname),
      contentType: request.file.mimetype,
      purpose: "prescription",
      uploadedBy: request.user.id,
      pharmacy: pharmacy.id,
    });
    prescription = await Prescription.create({
      customer: request.user.id,
      pharmacy: pharmacy.id,
      document: document.id,
    });
  } catch (error) {
    if (document) await PrivateDocument.deleteOne({ _id: document.id });
    await deletePrivateFile(storageKey);
    throw error;
  }
  await recordAudit({ actor: request.user.id, pharmacy: pharmacy.id, action: "prescription.submitted", entity: "Prescription", entityId: prescription.id });
  response.status(201).json({ data: { id: prescription.id, status: prescription.status, message: "Submitted for pharmacist review. This does not authorize dispensing." } });
}));

router.get("/prescriptions", allowRoles("admin", "manager", "pharmacist"), wrap(async (request, response) => {
  const scope = requirePharmacy(request, response, request.query.pharmacyId);
  if (!scope) return;
  const filter = await activePharmacyFilter(scope);
  if (request.query.status && !["pending", "approved", "rejected"].includes(request.query.status)) {
    return response.status(400).json({ error: "Invalid prescription status filter." });
  }
  if (request.query.status) filter.status = request.query.status;
  else if (request.user.role === "pharmacist") filter.status = "pending";
  response.json({
    data: await Prescription.find(filter)
      .populate({ path: "customer", select: "name email" })
      .populate({ path: "pharmacy", select: "name" })
      .populate({ path: "document", select: "originalName contentType" })
      .sort({ createdAt: -1 })
      .limit(200)
      .lean(),
  });
}));

router.get("/my-prescriptions", allowRoles("customer"), wrap(async (request, response) => {
  const data = await Prescription.find({ customer: request.user.id })
    .populate({ path: "pharmacy", select: "name city area" })
    .select("status pharmacistNotes reviewedAt pharmacy createdAt")
    .sort({ createdAt: -1 })
    .limit(100)
    .lean();
  response.json({ data });
}));

router.patch("/prescriptions/:id", allowRoles("pharmacist"), wrap(async (request, response) => {
  const { status, pharmacistNotes = "" } = request.body || {};
  if (!mongoose.isValidObjectId(request.params.id) || !["approved", "rejected"].includes(status) || typeof pharmacistNotes !== "string" || pharmacistNotes.length > 1000) {
    return response.status(400).json({ error: "Provide a valid prescription id, review status, and notes." });
  }
  const prescription = await Prescription.findById(request.params.id);
  if (!prescription) return response.status(404).json({ error: "Prescription not found." });
  if (!canAccessPharmacy(request, prescription.pharmacy)) return response.status(403).json({ error: "You cannot review this prescription." });
  if (prescription.status !== "pending") return response.status(409).json({ error: "This prescription has already been reviewed." });
  prescription.status = status;
  prescription.pharmacistNotes = pharmacistNotes.trim();
  prescription.reviewedBy = request.user.id;
  prescription.reviewedAt = new Date();
  await prescription.save();
  await recordAudit({ actor: request.user.id, pharmacy: prescription.pharmacy, action: `prescription.${status}`, entity: "Prescription", entityId: prescription.id });
  response.json({ data: { id: prescription.id, status: prescription.status, reviewedAt: prescription.reviewedAt } });
}));

router.get("/documents/:id", allowRoles(...staffRoles, "customer"), wrap(async (request, response) => {
  if (!mongoose.isValidObjectId(request.params.id)) return response.status(400).json({ error: "Invalid document id." });
  const document = await PrivateDocument.findById(request.params.id).lean();
  if (!document) return response.status(404).json({ error: "Document not found." });
  const ownsPrescription = document.purpose === "prescription" && document.uploadedBy?.toString() === request.user.id;
  const prescriptionStaff = document.purpose === "prescription" && ["admin", "manager", "pharmacist"].includes(request.user.role);
  const licenseStaff = document.purpose === "pharmacy_license" && ["admin", "manager"].includes(request.user.role);
  const canAccessDocument = ownsPrescription ||
    (canAccessPharmacy(request, document.pharmacy) && (prescriptionStaff || licenseStaff));
  if (!canAccessDocument) {
    return response.status(403).json({ error: "You cannot access this private document." });
  }
  const buffer = await readPrivateFile(document.storageKey);
  response.set({ "Content-Type": document.contentType, "Content-Disposition": `attachment; filename="${safeFilename(document.originalName)}"`, "X-Content-Type-Options": "nosniff", "Cache-Control": "private, no-store" });
  response.send(buffer);
}));

router.get("/documents/:id/preview", allowRoles("admin"), wrap(async (request, response) => {
  if (!mongoose.isValidObjectId(request.params.id)) return response.status(400).json({ error: "Invalid document id." });
  const document = await PrivateDocument.findById(request.params.id).lean();
  if (!document || document.purpose !== "prescription") return response.status(404).json({ error: "Prescription image not found." });
  if (!canAccessPharmacy(request, document.pharmacy)) return response.status(403).json({ error: "You cannot access this prescription image." });
  if (!["image/jpeg", "image/png"].includes(document.contentType)) return response.status(415).json({ error: "This document cannot be previewed as an image." });
  const buffer = await readPrivateFile(document.storageKey);
  response.set({
    "Content-Type": document.contentType,
    "Content-Length": buffer.length,
    "Content-Disposition": "inline",
    "X-Content-Type-Options": "nosniff",
    "Cache-Control": "private, no-store",
  });
  response.send(buffer);
}));

router.post("/pharmacies/:id/license-document", allowRoles("admin", "manager"), uploadLimiter, upload.single("file"), wrap(async (request, response) => {
  if (!mongoose.isValidObjectId(request.params.id) || !request.file || !isAllowedFile(request.file.buffer, request.file.mimetype)) {
    return response.status(400).json({ error: "Select a pharmacy and upload a valid PDF, JPEG, or PNG licence document." });
  }
  const pharmacy = await Pharmacy.findById(request.params.id);
  if (!pharmacy) return response.status(404).json({ error: "Pharmacy not found." });
  if (!canAccessPharmacy(request, pharmacy.id)) return response.status(403).json({ error: "You cannot manage this pharmacy." });
  const storageKey = await savePrivateFile(request.file.buffer);
  let document;
  try {
    document = await PrivateDocument.create({
      storageKey,
      originalName: safeFilename(request.file.originalname),
      contentType: request.file.mimetype,
      purpose: "pharmacy_license",
      uploadedBy: request.user.id,
      pharmacy: pharmacy.id,
    });
    pharmacy.licenseDocument = document.id;
    await pharmacy.save();
  } catch (error) {
    if (document) await PrivateDocument.deleteOne({ _id: document.id });
    await deletePrivateFile(storageKey);
    throw error;
  }
  await recordAudit({ actor: request.user.id, pharmacy: pharmacy.id, action: "pharmacy.license_uploaded", entity: "PrivateDocument", entityId: document.id });
  response.status(201).json({ data: { id: document.id, originalName: document.originalName } });
}));

router.get("/sales", allowRoles(...staffRoles), wrap(async (request, response) => {
  const scope = requirePharmacy(request, response, request.query.pharmacyId);
  if (!scope) return;
  const filter = await activePharmacyFilter(scope);
  response.json({
    data: await Sale.find(filter)
      .populate("customer", "name email")
      .populate("recordedBy", "name email")
      .populate("pharmacy", "name")
      .sort({ createdAt: -1 })
      .limit(200)
      .lean(),
  });
}));

router.post("/sales", allowRoles(...inventoryRoles), wrap(async (request, response) => {
  const { pharmacyId, customerId, customerEmail, lines } = request.body || {};
  const scope = requirePharmacy(request, response, pharmacyId);
  if (!scope) return;
  if (scope === "all" || (customerId && !mongoose.isValidObjectId(customerId)) || !Array.isArray(lines) || lines.length < 1 || lines.length > 100) {
    return response.status(400).json({ error: "Provide a pharmacy and 1-100 sale lines." });
  }
  let linkedCustomerId = customerId || null;
  if (customerEmail) {
    if (typeof customerEmail !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail.trim())) {
      return response.status(400).json({ error: "Enter a valid customer email." });
    }
    const customer = await User.findOne({ email: customerEmail.trim().toLowerCase(), role: "customer", isActive: true }).select("_id");
    if (!customer) return response.status(404).json({ error: "Customer account not found." });
    linkedCustomerId = customer.id;
  }
  const prepared = [];
  for (const line of lines) {
    if (!mongoose.isValidObjectId(line.medicineId) || !Number.isInteger(Number(line.quantity)) || Number(line.quantity) < 1 || (line.prescriptionId && !mongoose.isValidObjectId(line.prescriptionId))) {
      return response.status(400).json({ error: "A sale line has invalid medicine, quantity, or prescription details." });
    }
    const medicine = await Medicine.findOne({ _id: line.medicineId, pharmacy: scope, isActive: true, isDraft: { $ne: true } });
    if (!medicine) return response.status(404).json({ error: "A sale medicine does not belong to this pharmacy." });
    if (medicine.requiresPrescription) {
      if (!linkedCustomerId) return response.status(400).json({ error: `A customer account must be linked to the approved prescription for ${medicine.name}.` });
      const prescription = line.prescriptionId
        ? await Prescription.findOne({ _id: line.prescriptionId, pharmacy: scope, customer: linkedCustomerId, status: "approved" })
        : null;
      if (!prescription) return response.status(400).json({ error: `A pharmacist-approved prescription is required for ${medicine.name}.` });
      prepared.push({ medicine, line, prescription });
    } else {
      prepared.push({ medicine, line, prescription: null });
    }
  }
  const allocated = [];
  for (const item of prepared) {
    const consumed = await consumeBatchStock(item.medicine, scope, Number(item.line.quantity));
    if (!consumed) {
      for (const previous of allocated) await restoreBatchStock(previous.batches);
      return response.status(409).json({ error: `Insufficient unexpired batch stock for ${item.medicine.name}.` });
    }
    allocated.push({ medicine: item.medicine, quantity: Number(item.line.quantity), batches: consumed });
  }
  const total = prepared.reduce((sum, { medicine, line }) => sum + medicine.price * Number(line.quantity), 0);
  const decrementedMedicineIds = new Set();
  let sale;
  try {
    sale = await Sale.create({
      pharmacy: scope,
      customer: linkedCustomerId,
      invoiceNumber: `INV-${Date.now()}-${Math.floor(Math.random() * 10000).toString().padStart(4, "0")}`,
      lines: prepared.map(({ medicine, line, prescription }) => ({
        medicine: medicine.id,
        name: medicine.name,
        quantity: Number(line.quantity),
        unitPrice: medicine.price,
        prescription: prescription?.id || null,
      })),
      total,
      recordedBy: request.user.id,
    });
    for (const item of allocated) {
      const result = await Medicine.updateOne(
        { _id: item.medicine.id, pharmacy: scope, stock: { $gte: item.quantity } },
        { $inc: { stock: -item.quantity } },
      );
      if (result.modifiedCount !== 1) throw new Error("Inventory changed during sale recording.");
      decrementedMedicineIds.add(item.medicine.id.toString());
    }
  } catch (error) {
    if (sale) await Sale.deleteOne({ _id: sale.id });
    for (const item of allocated) {
      await restoreBatchStock(item.batches);
      if (decrementedMedicineIds.has(item.medicine.id.toString())) {
        await Medicine.updateOne({ _id: item.medicine.id }, { $inc: { stock: item.quantity } });
      }
    }
    throw error;
  }
  await recordAudit({ actor: request.user.id, pharmacy: scope, action: "sale.recorded", entity: "Sale", entityId: sale.id, details: { total, invoiceNumber: sale.invoiceNumber } });
  response.status(201).json({ data: sale });
}));

router.post("/returns", allowRoles(...inventoryRoles), wrap(async (request, response) => {
  const { saleId, reason } = request.body || {};
  if (!mongoose.isValidObjectId(saleId) || typeof reason !== "string" || reason.trim().length < 3 || reason.length > 1000) {
    return response.status(400).json({ error: "Provide a valid invoice and return reason." });
  }
  const sale = await Sale.findById(saleId);
  if (!sale) return response.status(404).json({ error: "Invoice not found." });
  if (!canAccessPharmacy(request, sale.pharmacy)) return response.status(403).json({ error: "You cannot manage this invoice." });
  if (sale.status !== "completed") return response.status(409).json({ error: "This invoice cannot receive another return request." });
  const returnRequest = await Return.create({
    sale: sale.id,
    pharmacy: sale.pharmacy,
    reason: reason.trim(),
    requestedBy: request.user.id,
  });
  await recordAudit({ actor: request.user.id, pharmacy: sale.pharmacy, action: "return.requested", entity: "Return", entityId: returnRequest.id });
  response.status(201).json({ data: returnRequest });
}));

router.get("/returns", allowRoles(...staffRoles), wrap(async (request, response) => {
  const scope = requirePharmacy(request, response, request.query.pharmacyId);
  if (!scope) return;
  const filter = await activePharmacyFilter(scope);
  response.json({ data: await Return.find(filter).populate("sale", "invoiceNumber total").sort({ createdAt: -1 }).limit(200).lean() });
}));

router.patch("/returns/:id", allowRoles("admin", "manager"), wrap(async (request, response) => {
  const { status } = request.body || {};
  if (!mongoose.isValidObjectId(request.params.id) || !["approved", "declined"].includes(status)) {
    return response.status(400).json({ error: "Provide a valid return id and review status." });
  }
  const returnRequest = await Return.findById(request.params.id);
  if (!returnRequest) return response.status(404).json({ error: "Return request not found." });
  if (!canAccessPharmacy(request, returnRequest.pharmacy)) return response.status(403).json({ error: "You cannot review this return." });
  if (returnRequest.status !== "requested") return response.status(409).json({ error: "This return has already been reviewed." });
  if (status === "approved" && !(await Sale.exists({ _id: returnRequest.sale, status: "completed" }))) {
    return response.status(409).json({ error: "This invoice has already been returned." });
  }
  returnRequest.status = status;
  returnRequest.reviewedBy = request.user.id;
  await returnRequest.save();
  if (status === "approved") await Sale.updateOne({ _id: returnRequest.sale }, { $set: { status: "returned" } });
  await recordAudit({ actor: request.user.id, pharmacy: returnRequest.pharmacy, action: `return.${status}`, entity: "Return", entityId: returnRequest.id });
  response.json({ data: returnRequest });
}));

router.get("/reports", allowRoles(...staffRoles), wrap(async (request, response) => {
  const scope = requirePharmacy(request, response, request.query.pharmacyId);
  if (!scope) return;
  const period = request.query.period === "monthly" ? "monthly" : "daily";
  const start = period === "monthly" ? startOfMonth() : startOfToday();
  const filter = { ...(await activePharmacyFilter(scope)), status: "completed", createdAt: { $gte: start } };
  const [summary, topItems] = await Promise.all([
    Sale.aggregate([{ $match: filter }, { $group: { _id: null, sales: { $sum: "$total" }, invoices: { $sum: 1 } } }]),
    Sale.aggregate([
      { $match: filter },
      { $unwind: "$lines" },
      { $group: { _id: "$lines.name", quantity: { $sum: "$lines.quantity" }, revenue: { $sum: { $multiply: ["$lines.quantity", "$lines.unitPrice"] } } } },
      { $sort: { revenue: -1 } },
      { $limit: 10 },
    ]),
  ]);
  response.json({ data: { period, from: start, sales: summary[0]?.sales || 0, invoices: summary[0]?.invoices || 0, topItems } });
}));

router.get("/audit", allowRoles("admin", "manager"), wrap(async (request, response) => {
  const scope = requirePharmacy(request, response, request.query.pharmacyId);
  if (!scope) return;
  const filter = await activePharmacyFilter(scope);
  response.json({
    data: await AuditLog.find(filter)
      .populate("actor", "name email role")
      .sort({ createdAt: -1 })
      .limit(200)
      .lean(),
  });
}));

function wrap(handler) {
  return (request, response, next) => Promise.resolve(handler(request, response, next)).catch(next);
}

function requirePharmacy(request, response, requestedId) {
  if (requestedId && !mongoose.isValidObjectId(requestedId)) {
    response.status(400).json({ error: "Invalid pharmacy id." });
    return null;
  }
  const pharmacy = pharmacyScope(request, requestedId);
  if (request.user.role === "admin" && !pharmacy && !requestedId) return "all";
  if (!pharmacy) {
    response.status(403).json({ error: "Your account is not assigned to this pharmacy." });
    return null;
  }
  return pharmacy.toString();
}

function canAccessPharmacy(request, pharmacyId) {
  return request.user.role === "admin" ||
    Boolean(request.user.pharmacy && request.user.pharmacy.toString() === pharmacyId.toString());
}

const pharmacyProfileMaxLengths = {
  name: 150,
  city: 120,
  area: 120,
  address: 500,
  phone: 24,
  email: 254,
  pharmacistName: 120,
  licenseNumber: 100,
  about: 1500,
};

function validatePharmacyProfile(input, { requireLocation = false } = {}) {
  for (const [field, maxLength] of Object.entries(pharmacyProfileMaxLengths)) {
    if (input[field] !== undefined &&
      (typeof input[field] !== "string" || input[field].trim().length > maxLength)) {
      return `Invalid ${field}.`;
    }
  }
  if (input.name !== undefined && input.name.trim().length < 2) return "Shop name must have at least two characters.";
  if (input.email?.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email.trim())) return "Enter a valid pharmacy email.";
  const hasLatitude = input.latitude !== undefined && input.latitude !== null && input.latitude !== "";
  const hasLongitude = input.longitude !== undefined && input.longitude !== null && input.longitude !== "";
  if (hasLatitude !== hasLongitude) return "Select a location pin on the map.";
  if (hasLatitude) {
    if (!["string", "number"].includes(typeof input.latitude) ||
        !["string", "number"].includes(typeof input.longitude) ||
        (typeof input.latitude === "string" && !input.latitude.trim()) ||
        (typeof input.longitude === "string" && !input.longitude.trim())) {
      return "Select valid map coordinates.";
    }
    const latitude = Number(input.latitude);
    const longitude = Number(input.longitude);
    if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90 ||
        !Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
      return "Select valid map coordinates.";
    }
  } else if (requireLocation) {
    return "Select the pharmacy location on the map before saving.";
  }
  return "";
}

function pickPharmacyProfile(input) {
  const fields = Object.fromEntries(
    Object.keys(pharmacyProfileMaxLengths)
      .filter((field) => typeof input[field] === "string")
      .map((field) => [field, input[field].trim()]),
  );
  if (input.latitude !== undefined && input.longitude !== undefined) {
    fields.latitude = Number(input.latitude);
    fields.longitude = Number(input.longitude);
  }
  return fields;
}

async function activePharmacyFilter(scope) {
  if (scope !== "all") return { pharmacy: scope };
  return { pharmacy: { $in: await Pharmacy.distinct("_id", { isActive: true }) } };
}

function validMedicine(input) {
  const optionalText = (value, maxLength) => value === undefined || value === "" ||
    (typeof value === "string" && value.trim().length <= maxLength);
  const priceMissing = input.price === undefined || input.price === null ||
    (typeof input.price === "string" && input.price.trim() === "");
  const priceValid = priceMissing ||
    ((typeof input.price === "number" || typeof input.price === "string") &&
      Number.isFinite(Number(input.price)) && Number(input.price) >= 0);
  return optionalText(input.sku, 120) &&
    optionalText(input.name, 150) &&
    optionalText(input.genericName, 150) &&
    optionalText(input.manufacturer, 150) &&
    optionalText(input.strength, 80) &&
    (input.productType === undefined || productTypes.includes(input.productType)) &&
    (input.category === undefined || input.category === "" || productCategories.includes(input.category)) &&
    priceValid;
}

function validSimpleInventoryInput(input) {
  const quantityMissing = input.quantity === undefined || input.quantity === null ||
    (typeof input.quantity === "string" && input.quantity.trim() === "");
  const quantity = quantityMissing ? 0 : Number(input.quantity);
  const expiryMissing = input.expiryDate === undefined || input.expiryDate === null ||
    (typeof input.expiryDate === "string" && input.expiryDate.trim() === "");
  const expiryDate = expiryMissing || typeof input.expiryDate !== "string"
    ? null
    : new Date(input.expiryDate);
  return (quantityMissing || ((typeof input.quantity === "number" || typeof input.quantity === "string") &&
    Number.isInteger(quantity) && quantity >= 0 && quantity <= 1_000_000)) &&
    (!expiryMissing && expiryDate
      ? Number.isFinite(expiryDate.getTime()) && expiryDate > new Date()
      : expiryMissing) &&
    ((input.productType === "store_product" || quantity === 0) || Boolean(expiryDate));
}

function validUpdatedMedicine(medicine) {
  return typeof medicine.name === "string" && medicine.name.trim().length <= 150 &&
    typeof medicine.genericName === "string" && medicine.genericName.trim().length <= 150 &&
    typeof medicine.manufacturer === "string" && medicine.manufacturer.trim().length <= 150 &&
    typeof medicine.strength === "string" && medicine.strength.trim().length <= 80 &&
    productTypes.includes(medicine.productType || "medicine") &&
    productCategories.includes(medicine.category) &&
    (medicine.price === null || (Number.isFinite(medicine.price) && medicine.price >= 0)) &&
    Number.isInteger(medicine.stock) && medicine.stock >= 0 && medicine.stock <= 1_000_000 &&
    (medicine.expiryDate === null || (medicine.expiryDate instanceof Date && Number.isFinite(medicine.expiryDate.getTime()))) &&
    (medicine.productType === "store_product" || !medicine.usesSimpleInventory || medicine.stock === 0 ||
      (medicine.expiryDate instanceof Date && medicine.expiryDate > new Date()));
}

function validBatchInput(batchNumber, expiryDate, quantity, price) {
  return typeof batchNumber === "string" && batchNumber.trim().length > 0 &&
    typeof expiryDate === "string" && Number.isFinite(Date.parse(expiryDate)) &&
    new Date(expiryDate) > new Date() &&
    Number.isInteger(Number(quantity)) && Number(quantity) > 0 && Number(quantity) <= 1_000_000 &&
    Number.isFinite(Number(price)) && Number(price) >= 0;
}

async function consumeBatchStock(medicine, pharmacyId, quantity) {
  const batches = await Batch.find({
    medicine: medicine.id,
    pharmacy: pharmacyId,
    quantity: { $gt: 0 },
    expiryDate: { $gt: new Date() },
  }).sort({ expiryDate: 1 });
  if (batches.reduce((total, batch) => total + batch.quantity, 0) < quantity) return null;

  let remaining = quantity;
  const consumed = [];
  for (const batch of batches) {
    if (!remaining) break;
    const take = Math.min(batch.quantity, remaining);
    const updated = await Batch.updateOne({ _id: batch.id, quantity: { $gte: take } }, { $inc: { quantity: -take } });
    if (updated.modifiedCount !== 1) {
      await restoreBatchStock(consumed);
      return null;
    }
    consumed.push({ batchId: batch.id, quantity: take });
    remaining -= take;
  }
  return consumed;
}

async function restoreBatchStock(batches) {
  for (const batch of batches) {
    await Batch.updateOne({ _id: batch.batchId }, { $inc: { quantity: batch.quantity } });
  }
}

function startOfToday() {
  const date = new Date();
  date.setUTCHours(0, 0, 0, 0);
  return date;
}

function startOfMonth() {
  const date = new Date();
  date.setUTCDate(1);
  date.setUTCHours(0, 0, 0, 0);
  return date;
}

function daysFromNow(days) {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000);
}

function safeFilename(filename) {
  return pathSafe(filename).slice(0, 150) || "document";
}

function pathSafe(filename) {
  return filename.replace(/[^\w.-]/g, "_").replace(/^\.+/, "");
}

export default router;
