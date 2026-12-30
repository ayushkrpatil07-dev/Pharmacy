import "dotenv/config";
import mongoose from "mongoose";
import Medicine from "./models/Medicine.js";
import Pharmacy from "./models/Pharmacy.js";
import Supplier from "./models/Supplier.js";

const legacyPharmacySlugs = [
  "greenway-pharmacy-pune",
  "little-leaf-pharmacy-pune",
  "morning-dew-pharmacy-pune",
];
const legacyMedicineSkus = [
  "DEMO-PR-001",
  "DEMO-WL-001",
  "DEMO-FA-001",
  "DEMO-PR-002",
  "DEMO-WL-002",
  "DEMO-FA-002",
];

try {
  const mongoUri = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/pharmacy_marketplace";
  await mongoose.connect(mongoUri);

  const pharmacies = await Pharmacy.find({ slug: { $in: legacyPharmacySlugs } }).select("_id").lean();
  const pharmacyIds = pharmacies.map((pharmacy) => pharmacy._id);
  const [medicines, archivedPharmacies, suppliers] = await Promise.all([
    Medicine.updateMany(
      { $or: [{ sku: { $in: legacyMedicineSkus } }, { pharmacy: { $in: pharmacyIds } }] },
      { $set: { isActive: false } },
    ),
    Pharmacy.updateMany({ _id: { $in: pharmacyIds } }, { $set: { isActive: false } }),
    Supplier.updateMany({ pharmacy: { $in: pharmacyIds } }, { $set: { isActive: false } }),
  ]);

  console.log(`Archived ${medicines.modifiedCount} medicines, ${archivedPharmacies.modifiedCount} pharmacies, and ${suppliers.modifiedCount} suppliers. No records were added or deleted.`);
} catch (error) {
  console.error("Could not archive the previous catalogue:", error.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
