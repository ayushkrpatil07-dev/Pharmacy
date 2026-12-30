import mongoose from "mongoose";

const privateDocumentSchema = new mongoose.Schema(
  {
    storageKey: { type: String, required: true, unique: true },
    originalName: { type: String, required: true, maxlength: 255 },
    contentType: { type: String, required: true },
    purpose: { type: String, enum: ["prescription", "pharmacy_license"], required: true, index: true },
    uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    pharmacy: { type: mongoose.Schema.Types.ObjectId, ref: "Pharmacy", required: true, index: true },
  },
  { timestamps: true },
);

export default mongoose.model("PrivateDocument", privateDocumentSchema);
