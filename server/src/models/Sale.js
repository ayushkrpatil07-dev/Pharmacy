import mongoose from "mongoose";

const saleSchema = new mongoose.Schema(
  {
    pharmacy: { type: mongoose.Schema.Types.ObjectId, ref: "Pharmacy", required: true, index: true },
    customer: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    invoiceNumber: { type: String, required: true, unique: true, trim: true },
    lines: [{
      medicine: { type: mongoose.Schema.Types.ObjectId, ref: "Medicine", required: true },
      name: { type: String, required: true },
      quantity: { type: Number, required: true, min: 1 },
      unitPrice: { type: Number, required: true, min: 0 },
      prescription: { type: mongoose.Schema.Types.ObjectId, ref: "Prescription", default: null },
    }],
    total: { type: Number, required: true, min: 0 },
    status: { type: String, enum: ["completed", "returned"], default: "completed", index: true },
    recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true },
);

export default mongoose.model("Sale", saleSchema);
