import mongoose from "mongoose";

const batchSchema = new mongoose.Schema(
  {
    medicine: { type: mongoose.Schema.Types.ObjectId, ref: "Medicine", required: true, index: true },
    pharmacy: { type: mongoose.Schema.Types.ObjectId, ref: "Pharmacy", required: true, index: true },
    batchNumber: { type: String, required: true, trim: true, maxlength: 80 },
    expiryDate: { type: Date, required: true, index: true },
    quantity: { type: Number, required: true, min: 0 },
    purchasePrice: { type: Number, required: true, min: 0 },
    supplier: { type: mongoose.Schema.Types.ObjectId, ref: "Supplier", default: null },
  },
  { timestamps: true },
);

batchSchema.index({ medicine: 1, pharmacy: 1, batchNumber: 1 }, { unique: true });

export default mongoose.model("Batch", batchSchema);
