import mongoose from "mongoose";

const medicineSchema = new mongoose.Schema(
  {
    sku: { type: String, required: true, unique: true, trim: true },
    pharmacy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Pharmacy",
      required: true,
      index: true,
    },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    name: { type: String, trim: true, maxlength: 150, default: "" },
    genericName: { type: String, trim: true, maxlength: 150, default: "Not specified" },
    manufacturer: { type: String, required: true, trim: true, maxlength: 150, default: "Not specified" },
    category: {
      type: String,
      enum: ["Pain relief", "Wellness", "First aid", "Other"],
      default: "Other",
      index: true,
    },
    strength: { type: String, trim: true, maxlength: 80, default: "Not specified" },
    price: { type: Number, min: 0, default: null },
    stock: { type: Number, required: true, min: 0, default: 0 },
    expiryDate: { type: Date, default: null },
    usesSimpleInventory: { type: Boolean, default: false },
    isDraft: { type: Boolean, default: false, index: true },
    imageStorageKey: { type: String, default: null, select: false },
    isCommon: { type: Boolean, default: false },
    searchCount: { type: Number, min: 0, default: 0 },
    requiresPrescription: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true },
);

medicineSchema.index({ name: "text", genericName: "text" });
medicineSchema.index({ searchCount: -1 });

export default mongoose.model("Medicine", medicineSchema);
