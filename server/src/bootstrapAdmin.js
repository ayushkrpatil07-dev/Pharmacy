import "dotenv/config";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import User from "./models/User.js";

const mongoUri = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/pharmacy_marketplace";
const { ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;

if (
  !ADMIN_NAME?.trim() ||
  !ADMIN_EMAIL || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(ADMIN_EMAIL.trim()) ||
  !ADMIN_PASSWORD || ADMIN_PASSWORD.length < 12 || ADMIN_PASSWORD.length > 128
) {
  console.error("Set a non-empty ADMIN_NAME, valid ADMIN_EMAIL, and ADMIN_PASSWORD (12-128 characters) before bootstrapping.");
  process.exit(1);
}

try {
  await mongoose.connect(mongoUri);
  await User.createIndexes();
  const existingAdmin = await User.exists({ role: "admin" });
  if (existingAdmin) throw new Error("An admin account already exists; refusing to create another bootstrap admin.");

  await User.create({
    name: ADMIN_NAME.trim(),
    email: ADMIN_EMAIL.trim().toLowerCase(),
    passwordHash: await bcrypt.hash(ADMIN_PASSWORD, 12),
    role: "admin",
  });
  console.log("Bootstrap admin created. Clear ADMIN_PASSWORD from your shell environment.");
} catch (error) {
  console.error("Could not bootstrap admin:", error.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
