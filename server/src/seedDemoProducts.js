import "dotenv/config";
import mongoose from "mongoose";
import Medicine from "./models/Medicine.js";
import Pharmacy from "./models/Pharmacy.js";

const demoItems = [
  { sku: "PC-DEMO-MED-001", productType: "medicine", name: "Paracetamol Tablets 500 mg", genericName: "Paracetamol", category: "Pain relief", strength: "500 mg", price: 18.5, stock: 40 },
  { sku: "PC-DEMO-MED-002", productType: "medicine", name: "Cetirizine Tablets 10 mg", genericName: "Cetirizine", category: "Allergy relief", strength: "10 mg", price: 22, stock: 35 },
  { sku: "PC-DEMO-MED-003", productType: "medicine", name: "Antacid Chewable Tablets", genericName: "Antacid", category: "Digestive care", strength: "Chewable tablets", price: 34, stock: 25 },
  { sku: "PC-DEMO-MED-004", productType: "medicine", name: "Oral Rehydration Salts Sachet", genericName: "Oral rehydration salts", category: "Oral rehydration", strength: "Single sachet", price: 22, stock: 30 },
  { sku: "PC-DEMO-MED-005", productType: "medicine", name: "Vitamin C Tablets 500 mg", genericName: "Ascorbic acid", category: "Vitamins & supplements", strength: "500 mg", price: 95, stock: 20 },
  { sku: "PC-DEMO-MED-006", productType: "medicine", name: "Throat Lozenges", genericName: "Throat lozenge", category: "Cold & cough", strength: "Lozenge", price: 42, stock: 28 },
  { sku: "PC-DEMO-MED-007", productType: "medicine", name: "Saline Nasal Drops", genericName: "Sodium chloride", category: "Cold & cough", strength: "Nasal drops", price: 50, stock: 18 },
  { sku: "PC-DEMO-MED-008", productType: "medicine", name: "Calamine Lotion", genericName: "Calamine", category: "Skin care", strength: "Topical lotion", price: 65, stock: 16 },
  { sku: "PC-DEMO-MED-009", productType: "medicine", name: "Povidone-Iodine Ointment", genericName: "Povidone-iodine", category: "First aid", strength: "Topical ointment", price: 85, stock: 14 },
  { sku: "PC-DEMO-MED-010", productType: "medicine", name: "Calcium + Vitamin D3 Tablets", genericName: "Calcium and cholecalciferol", category: "Vitamins & supplements", strength: "Tablet", price: 140, stock: 24 },
  { sku: "PC-DEMO-PROD-001", productType: "store_product", name: "Digital Thermometer", genericName: "Not applicable", category: "Medical devices", strength: "Digital", price: 180, stock: 12 },
  { sku: "PC-DEMO-PROD-002", productType: "store_product", name: "Digital Blood Pressure Monitor", genericName: "Not applicable", category: "Medical devices", strength: "Automatic", price: 1450, stock: 6 },
  { sku: "PC-DEMO-PROD-003", productType: "store_product", name: "Finger Pulse Oximeter", genericName: "Not applicable", category: "Medical devices", strength: "Portable", price: 950, stock: 8 },
  { sku: "PC-DEMO-PROD-004", productType: "store_product", name: "Adhesive Bandages Pack", genericName: "Not applicable", category: "Wound care", strength: "Pack of 10", price: 35, stock: 30 },
  { sku: "PC-DEMO-PROD-005", productType: "store_product", name: "Sterile Gauze Swabs", genericName: "Not applicable", category: "Wound care", strength: "Pack of 10", price: 55, stock: 22 },
  { sku: "PC-DEMO-PROD-006", productType: "store_product", name: "Absorbent Cotton Roll", genericName: "Not applicable", category: "Wound care", strength: "100 g", price: 48, stock: 20 },
  { sku: "PC-DEMO-PROD-007", productType: "store_product", name: "Disposable Face Masks", genericName: "Not applicable", category: "Hygiene", strength: "Pack of 10", price: 60, stock: 25 },
  { sku: "PC-DEMO-PROD-008", productType: "store_product", name: "Hand Sanitizer", genericName: "Not applicable", category: "Hygiene", strength: "500 ml", price: 120, stock: 15 },
  { sku: "PC-DEMO-PROD-009", productType: "store_product", name: "Reusable Hot Water Bag", genericName: "Not applicable", category: "Personal care", strength: "Standard size", price: 250, stock: 9 },
  { sku: "PC-DEMO-PROD-010", productType: "store_product", name: "Baby Diapers Pack", genericName: "Not applicable", category: "Baby care", strength: "Small pack", price: 299, stock: 10 },
];

const isLocalMongoUri = (uri) => {
  try {
    const hostname = new URL(uri).hostname;
    return hostname === "127.0.0.1" || hostname === "localhost" || hostname === "::1";
  } catch {
    return false;
  }
};

const localMongoUri = "mongodb://127.0.0.1:27017/pharmacy_marketplace";
const mongoUri = process.env.MONGODB_URI || localMongoUri;

if (!isLocalMongoUri(mongoUri)) {
  throw new Error("Demo seeding is restricted to local MongoDB. Do not seed a hosted database.");
}

try {
  await mongoose.connect(mongoUri);
  const pharmacy = await Pharmacy.findOne({ isActive: true }).sort({ createdAt: 1 }).select("_id").lean();
  if (!pharmacy) throw new Error("Create the pharmacy profile before adding demo products.");

  const before = await Medicine.countDocuments({ pharmacy: pharmacy._id, isActive: true });
  const result = await Medicine.bulkWrite(demoItems.map((item, index) => {
    const isMedicine = item.productType === "medicine";
    return {
      updateOne: {
        filter: { sku: item.sku },
        update: {
          $setOnInsert: {
            ...item,
            pharmacy: pharmacy._id,
            manufacturer: "Care Essentials",
            price: item.price,
            stock: item.stock,
            expiryDate: isMedicine ? new Date(Date.UTC(2028, 5 + (index % 6), 28)) : null,
            usesSimpleInventory: true,
            isDraft: false,
            isActive: true,
            requiresPrescription: false,
          },
        },
        upsert: true,
      },
    };
  }), { ordered: true });
  await Medicine.updateMany(
    { sku: { $in: demoItems.map((item) => item.sku) }, manufacturer: "Demo Healthcare" },
    { $set: { manufacturer: "Care Essentials" } },
    { timestamps: false },
  );
  const demoCount = await Medicine.countDocuments({
    pharmacy: pharmacy._id,
    sku: { $in: demoItems.map((item) => item.sku) },
    isActive: true,
  });
  const after = await Medicine.countDocuments({ pharmacy: pharmacy._id, isActive: true });
  console.log(`Added ${result.upsertedCount} demo items; ${demoCount}/20 demo items are active. Active inventory: ${before} → ${after}.`);
  console.log("Demo names, prices, manufacturers, and stock are illustrative; replace them before real use.");
} catch (error) {
  console.error("Could not seed demo products:", error.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
