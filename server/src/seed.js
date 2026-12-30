import "dotenv/config";
import mongoose from "mongoose";
import Medicine from "./models/Medicine.js";
import Pharmacy from "./models/Pharmacy.js";

const pharmacies = [
  { slug: "greenway-pharmacy-pune", name: "Greenway Community Pharmacy", city: "Pune", area: "Kothrud" },
  { slug: "little-leaf-pharmacy-pune", name: "Little Leaf Pharmacy", city: "Pune", area: "Aundh" },
  { slug: "morning-dew-pharmacy-pune", name: "Morning Dew Pharmacy", city: "Pune", area: "Baner" },
];

const medicines = [
  { sku: "DEMO-PR-001", pharmacySlug: pharmacies[0].slug, name: "Paracetamol", genericName: "Paracetamol", category: "Pain relief", strength: "500 mg", price: 24, stock: 20, requiresPrescription: false },
  { sku: "DEMO-WL-001", pharmacySlug: pharmacies[0].slug, name: "Vitamin C tablets", genericName: "Ascorbic acid", category: "Wellness", strength: "500 mg", price: 85, stock: 12, requiresPrescription: false },
  { sku: "DEMO-FA-001", pharmacySlug: pharmacies[1].slug, name: "Adhesive bandages", genericName: "First-aid dressing", category: "First aid", strength: "Pack of 10", price: 45, stock: 30, requiresPrescription: false },
  { sku: "DEMO-PR-002", pharmacySlug: pharmacies[1].slug, name: "Ibuprofen", genericName: "Ibuprofen", category: "Pain relief", strength: "200 mg", price: 38, stock: 15, requiresPrescription: true },
  { sku: "DEMO-WL-002", pharmacySlug: pharmacies[2].slug, name: "Oral rehydration salts", genericName: "Oral rehydration salts", category: "Wellness", strength: "21 g sachet", price: 22, stock: 25, requiresPrescription: false },
  { sku: "DEMO-FA-002", pharmacySlug: pharmacies[2].slug, name: "Antiseptic solution", genericName: "Antiseptic liquid", category: "First aid", strength: "100 ml", price: 78, stock: 8, requiresPrescription: false },
];

try {
  const mongoUri = process.env.MONGODB_URI;
  if (!mongoUri) throw new Error("MONGODB_URI is required. Set it in server/.env.");
  await mongoose.connect(mongoUri);

  const pharmacyIds = new Map();
  for (const pharmacy of pharmacies) {
    const savedPharmacy = await Pharmacy.findOneAndUpdate(
      { slug: pharmacy.slug },
      { $set: { ...pharmacy, isActive: true } },
      { upsert: true, new: true, runValidators: true },
    );
    pharmacyIds.set(pharmacy.slug, savedPharmacy._id);
  }

  for (const medicine of medicines) {
    const { pharmacySlug, ...catalogItem } = medicine;
    await Medicine.findOneAndUpdate(
      { sku: catalogItem.sku },
      { $set: { ...catalogItem, pharmacy: pharmacyIds.get(pharmacySlug), isActive: true } },
      { upsert: true, new: true, runValidators: true },
    );
  }

  console.log(`Loaded ${medicines.length} fictional sample items across ${pharmacies.length} pharmacies.`);
} catch (error) {
  console.error("Could not seed sample catalog:", error.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
