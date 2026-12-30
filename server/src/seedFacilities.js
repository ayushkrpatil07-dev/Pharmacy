import "dotenv/config";
import mongoose from "mongoose";
import Hospital from "./models/Hospital.js";
import Lab from "./models/Lab.js";

const hospitalId = new mongoose.Types.ObjectId("656a00100000000000000001");
const labId = new mongoose.Types.ObjectId("656a00100000000000000002");

const hospital = {
  _id: hospitalId,
  name: "CityCare Hospital",
  address: "Pune, Maharashtra",
  city: "Pune",
  doctorName: "Dr. Asha Kulkarni",
  doctorEducation: "MBBS, MD",
  doctorDegree: "General Medicine",
  firstVisitFee: 500,
  followUpFee: 250,
  diagnostics: [
    { name: "ECG", fee: 300, resultTime: "Same day" },
    { name: "Digital X-ray", fee: 500, resultTime: "Same day" },
    { name: "2D Echo", fee: 1500, resultTime: "Same day" },
  ],
  roomFees: { icu: 5000, normalRoom: 2500, acRoom: 3500, generalWard: 1000 },
  isSample: true,
  isActive: true,
};

const lab = {
  _id: labId,
  name: "CityCare Diagnostics",
  address: "Pune, Maharashtra",
  city: "Pune",
  tests: [
    { name: "Complete Blood Count (CBC)", fee: 350, resultTime: "Same day" },
    { name: "Blood Glucose - Fasting", fee: 120, resultTime: "Same day" },
    { name: "HbA1c", fee: 450, resultTime: "Next day" },
    { name: "Lipid Profile", fee: 650, resultTime: "Next day" },
    { name: "Liver Function Test", fee: 750, resultTime: "Next day" },
    { name: "Kidney Function Test", fee: 700, resultTime: "Next day" },
    { name: "Thyroid Stimulating Hormone (TSH)", fee: 400, resultTime: "Next day" },
    { name: "Urine Routine Examination", fee: 180, resultTime: "Same day" },
    { name: "Vitamin D", fee: 900, resultTime: "2 days" },
    { name: "Dengue NS1 Antigen", fee: 650, resultTime: "Same day" },
  ],
  isSample: true,
  isActive: true,
};

const isLocalMongoUri = (uri) => {
  try {
    const hostname = new URL(uri).hostname;
    return hostname === "127.0.0.1" || hostname === "localhost" || hostname === "::1";
  } catch {
    return false;
  }
};

const configuredUri = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/pharmacy_marketplace";
if (!isLocalMongoUri(configuredUri)) {
  throw new Error("Example facility seeding is restricted to local MongoDB. Remote databases are not modified.");
}

try {
  await mongoose.connect(configuredUri);
  const [hospitalResult, labResult] = await Promise.all([
    Hospital.updateOne({ _id: hospitalId }, { $setOnInsert: hospital }, { upsert: true }),
    Lab.updateOne({ _id: labId }, { $setOnInsert: lab }, { upsert: true }),
  ]);
  const [hospitalRecord, labRecord] = await Promise.all([
    Hospital.findById(hospitalId).select("isSample").lean(),
    Lab.findById(labId).select("isSample tests").lean(),
  ]);
  console.log(`Added ${hospitalResult.upsertedCount} hospital and ${labResult.upsertedCount} lab example listing(s).`);
  console.log(`The listings are marked as example information; lab test rows: ${labRecord?.tests.length || 0}.`);
  if (!hospitalRecord?.isSample || !labRecord?.isSample) {
    console.log("An existing record with a fixed example ID has been edited; it was left unchanged.");
  }
} catch (error) {
  console.error("Could not add example facility listings:", error.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
