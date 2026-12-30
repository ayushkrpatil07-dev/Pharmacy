import cors from "cors";
import cookieParser from "cookie-parser";
import express from "express";
import { rateLimit } from "express-rate-limit";
import helmet from "helmet";
import multer from "multer";
import Batch from "./models/Batch.js";
import Enquiry from "./models/Enquiry.js";
import Medicine from "./models/Medicine.js";
import Pharmacy from "./models/Pharmacy.js";
import Prescription from "./models/Prescription.js";
import PrivateDocument from "./models/PrivateDocument.js";
import Sale from "./models/Sale.js";
import authRoutes from "./routes/auth.js";
import facilityRoutes from "./routes/facilities.js";
import operationsRoutes from "./routes/operations.js";
import { recordAudit } from "./services/audit.js";
import { deletePrivateFile, isAllowedFile, savePrivateFile } from "./services/privateFiles.js";
import { readProductImage } from "./services/productImages.js";

const app = express();
const enquiryLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 8,
  standardHeaders: "draft-7",
  legacyHeaders: false,
});
const searchLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 120,
  standardHeaders: "draft-7",
  legacyHeaders: false,
});
const publicPrescriptionLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-7",
  legacyHeaders: false,
});
const publicPrescriptionUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (_request, file, callback) => {
    if (!["image/jpeg", "image/png"].includes(file.mimetype)) return callback(null, false);
    callback(null, true);
  },
});

const contentSecurityPolicy = process.env.NODE_ENV === "production"
  ? {
    directives: {
      "script-src": ["'self'"],
      "style-src": ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
      "img-src": ["'self'", "data:", "blob:"],
      "connect-src": ["'self'"],
    },
  }
  : false;

app.use(helmet({ contentSecurityPolicy }));
app.use(cors({ origin: process.env.CLIENT_ORIGIN || "http://localhost:5173", credentials: true }));
app.use(express.json({ limit: "100kb" }));
app.use(cookieParser());

app.use("/api/auth", authRoutes);
app.use("/api", facilityRoutes);
app.use("/api/operations", operationsRoutes);

app.get("/api/health", (_request, response) => {
  response.json({
    status: "ok",
    database: Medicine.db.readyState === 1 ? "connected" : "disconnected",
  });
});

app.get("/api/pharmacies", async (_request, response, next) => {
  try {
    const pharmacy = await Pharmacy.findOne({ isActive: true })
      .select("name city area about address phone email pharmacistName licenseNumber")
      .sort({ createdAt: 1 })
      .lean();
    const data = pharmacy ? [pharmacy] : [];
    response.json({ data });
  } catch (error) {
    next(error);
  }
});

app.get("/api/medicines/:id/image", async (request, response, next) => {
  try {
    if (!/^[\da-f]{24}$/i.test(request.params.id)) return response.status(400).json({ error: "Invalid medicine id." });
    const filter = { _id: request.params.id, isActive: true };
    if (request.user?.role === "customer") filter.isDraft = { $ne: true };
    const medicine = await Medicine.findOne(filter).select("pharmacy").select("+imageStorageKey").lean();
    if (!medicine?.imageStorageKey) return response.status(404).json({ error: "Medicine image not found." });
    if (
      request.user &&
      !["admin", "customer"].includes(request.user.role) &&
      request.user.pharmacy?.toString() !== medicine.pharmacy.toString()
    ) return response.status(403).json({ error: "You cannot access this pharmacy's medicine image." });
    const image = await readProductImage(medicine.imageStorageKey);
    response.set({
      "Content-Type": image.contentType,
      "Content-Length": image.buffer.length,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, max-age=3600",
    });
    response.send(image.buffer);
  } catch (error) {
    next(error);
  }
});

app.post("/api/medicine-searches", searchLimiter, async (request, response, next) => {
  try {
    const query = typeof request.body?.query === "string" ? request.body.query.trim() : "";
    if (query.length < 2 || query.length > 100) {
      return response.status(400).json({ error: "Search text must be between 2 and 100 characters." });
    }
    const safeQuery = escapeRegex(query);
    const pharmacy = await Pharmacy.findOne({ isActive: true }).sort({ createdAt: 1 }).select("_id").lean();
    const activePharmacies = pharmacy ? [pharmacy._id] : [];
    const matches = await Medicine.find({
      isActive: true,
      isDraft: { $ne: true },
      pharmacy: { $in: activePharmacies },
      $or: [
        { name: { $regex: safeQuery, $options: "i" } },
        { genericName: { $regex: safeQuery, $options: "i" } },
        { manufacturer: { $regex: safeQuery, $options: "i" } },
      ],
    }).select("_id").limit(500).lean();
    if (matches.length) {
      await Medicine.updateMany(
        { _id: { $in: matches.map((medicine) => medicine._id) }, isActive: true },
        { $inc: { searchCount: 1 } },
        { timestamps: false },
      );
    }
    response.json({ matched: matches.length });
  } catch (error) {
    next(error);
  }
});

app.post("/api/enquiries", enquiryLimiter, async (request, response, next) => {
  try {
    const { pharmacyId, name, email, message } = request.body || {};
    if (
      typeof pharmacyId !== "string" || !/^[\da-f]{24}$/i.test(pharmacyId) ||
      typeof name !== "string" || name.trim().length < 2 || name.length > 120 ||
      typeof email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
      typeof message !== "string" || message.trim().length < 5 || message.length > 2000
    ) return response.status(400).json({ error: "Provide a pharmacy, your name, a valid email, and an enquiry." });

    const pharmacy = await Pharmacy.findOne({ _id: pharmacyId, isActive: true }).select("_id");
    if (!pharmacy) return response.status(404).json({ error: "Pharmacy not found." });
    const enquiry = await Enquiry.create({
      pharmacy: pharmacy.id,
      name: name.trim(),
      email: email.trim().toLowerCase(),
      message: message.trim(),
    });
    await recordAudit({ pharmacy: pharmacy.id, action: "enquiry.created", entity: "Enquiry", entityId: enquiry.id });
    response.status(201).json({ data: { id: enquiry.id, status: enquiry.status } });
  } catch (error) {
    next(error);
  }
});

app.post("/api/prescriptions", publicPrescriptionLimiter, publicPrescriptionUpload.single("file"), async (request, response, next) => {
  try {
    const { name, phone, consent } = request.body || {};
    const normalizedPhone = typeof phone === "string" ? phone.replace(/[^\d+]/g, "") : "";
    if (
      typeof name !== "string" || name.trim().length < 2 || name.trim().length > 120 ||
      !/^\+?\d{10,15}$/.test(normalizedPhone) ||
      consent !== "true" ||
      !request.file ||
      !isAllowedFile(request.file.buffer, request.file.mimetype)
    ) return response.status(400).json({ error: "Provide your name, a valid phone number, consent, and a JPEG or PNG prescription image (5 MB maximum)." });

    const pharmacy = await Pharmacy.findOne({ isActive: true }).sort({ createdAt: 1 }).select("_id").lean();
    if (!pharmacy) return response.status(409).json({ error: "The pharmacy profile is not ready to receive prescription images." });

    const storageKey = await savePrivateFile(request.file.buffer);
    let document;
    let prescription;
    try {
      document = await PrivateDocument.create({
        storageKey,
        originalName: request.file.mimetype === "image/png" ? "prescription.png" : "prescription.jpg",
        contentType: request.file.mimetype,
        purpose: "prescription",
        pharmacy: pharmacy._id,
      });
      prescription = await Prescription.create({
        pharmacy: pharmacy._id,
        document: document.id,
        submitterName: name.trim(),
        submitterPhone: normalizedPhone,
        consentAt: new Date(),
      });
    } catch (error) {
      if (document) await PrivateDocument.deleteOne({ _id: document.id });
      await deletePrivateFile(storageKey);
      throw error;
    }

    await recordAudit({
      pharmacy: pharmacy._id,
      action: "prescription.submitted",
      entity: "Prescription",
      entityId: prescription.id,
      details: { source: "public_form" },
    });
    response.status(201).json({ data: { id: prescription.id, message: "Prescription image sent privately to the pharmacy. This is not an order or dispensing approval." } });
  } catch (error) {
    next(error);
  }
});

app.get("/api/medicines", async (request, response, next) => {
  try {
    if (typeof request.query.pharmacyId === "string" &&
        request.query.pharmacyId.trim() &&
        !/^[\da-f]{24}$/i.test(request.query.pharmacyId.trim())) {
      return response.status(400).json({ error: "pharmacyId must be a valid identifier." });
    }
    const pharmacy = await Pharmacy.findOne({ isActive: true }).sort({ createdAt: 1 }).select("_id").lean();
    if (!pharmacy) return response.json({ data: [] });
    const filter = { isActive: true, isDraft: { $ne: true }, pharmacy: pharmacy._id };
    if (typeof request.query.category === "string" && request.query.category.trim()) {
      filter.category = request.query.category.trim();
    }
    if (typeof request.query.pharmacyId === "string" && request.query.pharmacyId.trim()) {
      if (request.query.pharmacyId.trim() !== pharmacy._id.toString()) return response.json({ data: [] });
      filter.pharmacy = request.query.pharmacyId.trim();
    }

    const term = typeof request.query.q === "string" ? request.query.q.trim() : "";
    if (term) {
      const safeTerm = escapeRegex(term.slice(0, 100));
      filter.$or = [
        { name: { $regex: safeTerm, $options: "i" } },
        { genericName: { $regex: safeTerm, $options: "i" } },
        { manufacturer: { $regex: safeTerm, $options: "i" } },
      ];
    }

    const data = await Medicine.find(filter)
      .populate({ path: "pharmacy", match: { isActive: true }, select: "name city area" })
      .select("name genericName manufacturer productType category strength price stock expiryDate usesSimpleInventory isCommon searchCount requiresPrescription pharmacy updatedAt")
      .select("+imageStorageKey")
      .sort({ name: 1 })
      .limit(100)
      .lean();
    const activeMedicines = data.filter((medicine) => medicine.pharmacy);
    const medicineIds = activeMedicines.map((medicine) => medicine._id);
    const legacyMedicineIds = activeMedicines
      .filter((medicine) => !medicine.usesSimpleInventory)
      .map((medicine) => medicine._id);
    const [batches, sales] = medicineIds.length
      ? await Promise.all([
        legacyMedicineIds.length
          ? Batch.find({
            medicine: { $in: legacyMedicineIds },
            quantity: { $gt: 0 },
            expiryDate: { $gt: new Date() },
          }).select("medicine expiryDate quantity").sort({ expiryDate: 1 }).lean()
          : Promise.resolve([]),
        Sale.aggregate([
          { $match: { status: "completed", "lines.medicine": { $in: medicineIds } } },
          { $unwind: "$lines" },
          { $match: { "lines.medicine": { $in: medicineIds } } },
          { $group: { _id: "$lines.medicine", soldCount: { $sum: "$lines.quantity" } } },
        ]),
      ])
      : [[], []];
    const soldCounts = new Map(sales.map((row) => [row._id.toString(), row.soldCount]));
    const batchSummary = new Map();
    for (const batch of batches) {
      const key = batch.medicine.toString();
      const summary = batchSummary.get(key) || { quantity: 0, nextExpiry: batch.expiryDate };
      summary.quantity += batch.quantity;
      batchSummary.set(key, summary);
    }

    response.json({
      data: activeMedicines.map((medicine) => {
        const summary = batchSummary.get(medicine._id.toString());
        const simpleExpiryIsValid = medicine.expiryDate && medicine.expiryDate > new Date();
        const stock = medicine.usesSimpleInventory
          ? (medicine.productType === "store_product" || simpleExpiryIsValid ? medicine.stock : 0)
          : summary?.quantity || 0;
        const { imageStorageKey, usesSimpleInventory, ...publicMedicine } = medicine;
        return {
          ...publicMedicine,
          imageUrl: imageStorageKey ? `/api/medicines/${medicine._id}/image` : null,
          stock,
          stockStatus: stock === 0 ? "Out of stock" : stock <= 5 ? "Low stock" : "In stock",
          nextExpiry: usesSimpleInventory ? medicine.expiryDate : summary?.nextExpiry || null,
          soldCount: soldCounts.get(medicine._id.toString()) || 0,
        };
      }),
    });
  } catch (error) {
    next(error);
  }
});

app.use((error, _request, response, _next) => {
  console.error(error);
  if (error.code === 11000) return response.status(409).json({ error: "A record with that unique value already exists." });
  if (error.name === "ValidationError" || error.name === "CastError") return response.status(400).json({ error: "The submitted data is invalid." });
  if (error.name === "MulterError") return response.status(error.code === "LIMIT_FILE_SIZE" ? 413 : 400).json({ error: "The uploaded file is invalid or too large." });
  if (error.status && error.status < 500) return response.status(error.status).json({ error: error.message });
  response.status(500).json({ error: "An unexpected server error occurred." });
});

const escapeRegex = (value) => {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
};

export default app;
