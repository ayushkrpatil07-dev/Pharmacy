import mongoose from "mongoose";

const diagnosticSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    fee: { type: Number, required: true, min: 0 },
    resultTime: { type: String, required: true, trim: true, maxlength: 100 },
  },
  { _id: false },
);

const roomChargeSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    fee: { type: Number, required: true, min: 0 },
  },
  { _id: false },
);

const hospitalSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 150 },
    address: { type: String, required: true, trim: true, maxlength: 500 },
    city: { type: String, trim: true, maxlength: 120, default: "" },
    phone: { type: String, trim: true, maxlength: 24, default: "" },
    doctorName: { type: String, trim: true, maxlength: 120, default: "" },
    doctorEducation: { type: String, trim: true, maxlength: 200, default: "" },
    doctorDegree: { type: String, trim: true, maxlength: 120, default: "" },
    firstVisitFee: { type: Number, min: 0, default: null },
    followUpFee: { type: Number, min: 0, default: null },
    diagnostics: { type: [diagnosticSchema], default: [] },
    roomCharges: { type: [roomChargeSchema], default: [] },
    roomFees: {
      icu: { type: Number, min: 0, default: null },
      normalRoom: { type: Number, min: 0, default: null },
      acRoom: { type: Number, min: 0, default: null },
      generalWard: { type: Number, min: 0, default: null },
    },
    singletonKey: { type: String, default: "primary", select: false },
    isSample: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true },
);

hospitalSchema.index(
  { singletonKey: 1 },
  { unique: true, partialFilterExpression: { singletonKey: "primary", isActive: true } },
);

export default mongoose.model("Hospital", hospitalSchema);
