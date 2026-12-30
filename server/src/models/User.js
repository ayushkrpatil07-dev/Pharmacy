import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    role: {
      type: String,
      enum: ["customer", "admin", "manager", "pharmacist", "staff"],
      default: "customer",
      index: true,
    },
    pharmacy: { type: mongoose.Schema.Types.ObjectId, ref: "Pharmacy", default: null },
    isActive: { type: Boolean, default: true, index: true },
    adminSlot: { type: String, default: "primary", select: false },
  },
  { timestamps: true },
);

userSchema.index({ adminSlot: 1 }, { unique: true, partialFilterExpression: { role: "admin" } });

export default mongoose.model("User", userSchema);
