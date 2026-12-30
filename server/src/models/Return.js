import mongoose from "mongoose";

const returnSchema = new mongoose.Schema(
  {
    sale: { type: mongoose.Schema.Types.ObjectId, ref: "Sale", required: true, index: true },
    pharmacy: { type: mongoose.Schema.Types.ObjectId, ref: "Pharmacy", required: true, index: true },
    reason: { type: String, required: true, trim: true, maxlength: 1000 },
    status: { type: String, enum: ["requested", "approved", "declined"], default: "requested" },
    requestedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true },
);

export default mongoose.model("Return", returnSchema);
