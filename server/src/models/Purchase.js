import mongoose from "mongoose";

const purchaseSchema = new mongoose.Schema(
  {
    pharmacy: { type: mongoose.Schema.Types.ObjectId, ref: "Pharmacy", required: true, index: true },
    supplier: { type: mongoose.Schema.Types.ObjectId, ref: "Supplier", required: true },
    reference: { type: String, required: true, trim: true, maxlength: 100 },
    receivedAt: { type: Date, default: Date.now },
    lines: [{
      medicine: { type: mongoose.Schema.Types.ObjectId, ref: "Medicine", required: true },
      batchNumber: { type: String, required: true, trim: true },
      expiryDate: { type: Date, required: true },
      quantity: { type: Number, required: true, min: 1 },
      unitCost: { type: Number, required: true, min: 0 },
    }],
    total: { type: Number, required: true, min: 0 },
    recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true },
);

export default mongoose.model("Purchase", purchaseSchema);
