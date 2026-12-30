import mongoose from "mongoose";

const auditLogSchema = new mongoose.Schema(
  {
    actor: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null, index: true },
    pharmacy: { type: mongoose.Schema.Types.ObjectId, ref: "Pharmacy", default: null, index: true },
    action: { type: String, required: true, maxlength: 100, index: true },
    entity: { type: String, required: true, maxlength: 100 },
    entityId: { type: String, default: "" },
    details: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { timestamps: true },
);

export default mongoose.model("AuditLog", auditLogSchema);
