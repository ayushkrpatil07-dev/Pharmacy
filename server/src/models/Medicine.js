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
    name: { type: String, required: true, trim: true },
    genericName: { type: String, required: true, trim: true },
    category: {
      type: String,
      required: true,
      enum: ["Pain relief", "Wellness", "First aid"],
      index: true,
    },
    strength: { type: String, required: true, trim: true },
    price: { type: Number, required: true, min: 0 },
    stock: { type: Number, required: true, min: 0, default: 0 },
    requiresPrescription: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true },
);

medicineSchema.index({ name: "text", genericName: "text" });

export default mongoose.model("Medicine", medicineSchema);
