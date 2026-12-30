import mongoose from "mongoose";

const pharmacySchema = new mongoose.Schema(
  {
    slug: { type: String, required: true, unique: true, trim: true },
    name: { type: String, required: true, trim: true },
    city: { type: String, trim: true, default: "", index: true },
    area: { type: String, trim: true, default: "" },
    about: { type: String, trim: true, maxlength: 1500, default: "" },
    address: { type: String, trim: true, maxlength: 500, default: "" },
    latitude: { type: Number, min: -90, max: 90, default: null },
    longitude: { type: Number, min: -180, max: 180, default: null },
    phone: { type: String, trim: true, default: "" },
    email: { type: String, trim: true, lowercase: true, default: "" },
    pharmacistName: { type: String, trim: true, default: "" },
    licenseNumber: { type: String, trim: true, default: "" },
    licenseDocument: { type: mongoose.Schema.Types.ObjectId, ref: "PrivateDocument", default: null },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true },
);

export default mongoose.model("Pharmacy", pharmacySchema);
