import mongoose from "mongoose";

const prescriptionSchema = new mongoose.Schema(
  {
    customer: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    pharmacy: { type: mongoose.Schema.Types.ObjectId, ref: "Pharmacy", required: true, index: true },
    document: { type: mongoose.Schema.Types.ObjectId, ref: "PrivateDocument", required: true },
    status: { type: String, enum: ["pending", "approved", "rejected"], default: "pending", index: true },
    pharmacistNotes: { type: String, trim: true, maxlength: 1000, default: "" },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    reviewedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

export default mongoose.model("Prescription", prescriptionSchema);
