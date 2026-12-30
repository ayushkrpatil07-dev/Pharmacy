import { Router } from "express";
import bcrypt from "bcryptjs";
import { rateLimit } from "express-rate-limit";
import mongoose from "mongoose";
import Pharmacy from "../models/Pharmacy.js";
import User from "../models/User.js";
import { allowRoles, createToken, requireAuth, sessionCookie } from "../middleware/auth.js";
import { recordAudit } from "../services/audit.js";

const router = Router();
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Too many sign-in attempts. Try again later." },
});
const adminSetupLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Too many administrator setup attempts. Try again later." },
});

router.get("/admin-setup/status", async (request, response, next) => {
  try {
    response.set("Cache-Control", "no-store");
    response.json({
      available: process.env.NODE_ENV !== "production" &&
        isLoopbackRequest(request) &&
        !(await User.exists({ role: "admin" })),
    });
  } catch (error) {
    next(error);
  }
});

router.post("/admin-setup", adminSetupLimiter, async (request, response, next) => {
  try {
    if (process.env.NODE_ENV === "production" || !isLoopbackRequest(request)) {
      return response.status(403).json({ error: "First administrator setup is available only on the local development server." });
    }

    const { name, email, password } = request.body || {};
    if (
      typeof name !== "string" || name.trim().length < 2 || name.trim().length > 120 ||
      typeof email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
      typeof password !== "string" || password.length < 12 || password.length > 128
    ) {
      return response.status(400).json({ error: "Enter a name, valid email, and password with at least 12 characters." });
    }

    await User.createIndexes();
    if (await User.exists({ role: "admin" })) {
      return response.status(409).json({ error: "An administrator account already exists." });
    }

    const user = await User.create({
      name: name.trim(),
      email: email.trim().toLowerCase(),
      passwordHash: await bcrypt.hash(password, 12),
      role: "admin",
    });
    response.cookie("session", createToken(user), sessionCookie);
    response.status(201).json({ user: publicUser(user) });
  } catch (error) {
    if (error.code === 11000 && error.keyPattern?.adminSlot) {
      return response.status(409).json({ error: "An administrator account already exists." });
    }
    next(error);
  }
});

router.post("/register", loginLimiter, async (request, response, next) => {
  try {
    const { name, email, password } = request.body || {};
    if (
      typeof name !== "string" || name.trim().length < 2 || name.trim().length > 120 ||
      typeof email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
      typeof password !== "string" || password.length < 12 || password.length > 128
    ) {
      return response.status(400).json({ error: "Enter a name, valid email, and password with at least 12 characters." });
    }

    const normalizedEmail = email.trim().toLowerCase();
    if (await User.exists({ email: normalizedEmail })) {
      return response.status(409).json({ error: "An account with that email already exists." });
    }

    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      passwordHash: await bcrypt.hash(password, 12),
      role: "customer",
    });
    response.cookie("session", createToken(user), sessionCookie);
    response.status(201).json({ user: publicUser(user) });
  } catch (error) {
    next(error);
  }
});

router.post("/login", loginLimiter, async (request, response, next) => {
  try {
    const { email, password } = request.body || {};
    if (typeof email !== "string" || typeof password !== "string" || !password.length || password.length > 128) {
      return response.status(400).json({ error: "Enter your email and password." });
    }
    const user = await User.findOne({ email: email.trim().toLowerCase(), isActive: true }).select("+passwordHash");
    const passwordMatches = user && await bcrypt.compare(password, user.passwordHash);
    if (!passwordMatches) return response.status(401).json({ error: "Email or password is incorrect." });

    response.cookie("session", createToken(user), sessionCookie);
    response.json({ user: publicUser(user) });
  } catch (error) {
    next(error);
  }
});

router.post("/logout", (_request, response) => {
  response.clearCookie("session", { ...sessionCookie, maxAge: undefined });
  response.status(204).end();
});

router.get("/me", (request, response, next) => {
  if (!request.cookies?.session) return response.json({ user: null });
  return requireAuth(request, response, (error) => {
    if (error) return next(error);
    response.json({ user: publicUser(request.user) });
  });
});

router.post("/staff", requireAuth, allowRoles("admin"), async (request, response, next) => {
  try {
    const { name, email, password, role, pharmacy } = request.body || {};
    const allowedRoles = ["manager", "pharmacist", "staff"];
    if (
      typeof name !== "string" || name.trim().length < 2 || name.trim().length > 120 ||
      typeof email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
      typeof password !== "string" || password.length < 12 || password.length > 128 ||
      !allowedRoles.includes(role) || (pharmacy && !mongoose.isValidObjectId(pharmacy))
    ) {
      return response.status(400).json({ error: "Provide a name, valid email, 12-character password, and staff role." });
    }
    if (pharmacy && !(await Pharmacy.exists({ _id: pharmacy, isActive: true }))) {
      return response.status(404).json({ error: "Pharmacy not found." });
    }
    const user = await User.create({
      name: name.trim(),
      email: email.trim().toLowerCase(),
      passwordHash: await bcrypt.hash(password, 12),
      role,
      pharmacy: pharmacy || null,
    });
    await recordAudit({ actor: request.user.id, pharmacy: user.pharmacy, action: "staff.created", entity: "User", entityId: user.id, details: { role } });
    response.status(201).json({ user: publicUser(user) });
  } catch (error) {
    next(error);
  }
});

router.get("/users", requireAuth, allowRoles("admin"), async (request, response, next) => {
  try {
    const filter = {};
    if (request.query.pharmacyId) {
      if (!mongoose.isValidObjectId(request.query.pharmacyId)) {
        return response.status(400).json({ error: "Invalid pharmacy id." });
      }
      filter.pharmacy = request.query.pharmacyId;
    }
    const users = await User.find(filter)
      .select("name email role pharmacy isActive createdAt")
      .populate({ path: "pharmacy", select: "name" })
      .sort({ createdAt: -1 })
      .limit(500)
      .lean();
    response.json({ data: users.map(manageableUser) });
  } catch (error) {
    next(error);
  }
});

router.patch("/users/:id", requireAuth, allowRoles("admin"), async (request, response, next) => {
  try {
    if (!mongoose.isValidObjectId(request.params.id)) return response.status(400).json({ error: "Invalid user id." });
    const { role, pharmacy, isActive } = request.body || {};
    const allowedRoles = ["customer", "manager", "pharmacist", "staff"];
    const pharmacyId = pharmacy || null;
    if (
      !allowedRoles.includes(role) ||
      typeof isActive !== "boolean" ||
      (pharmacyId && !mongoose.isValidObjectId(pharmacyId))
    ) return response.status(400).json({ error: "Provide a valid role, account status, and pharmacy." });
    if (pharmacyId && !(await Pharmacy.exists({ _id: pharmacyId, isActive: true }))) {
      return response.status(404).json({ error: "Pharmacy not found." });
    }

    const user = await User.findById(request.params.id);
    if (!user) return response.status(404).json({ error: "User not found." });
    if (user.id === request.user.id) {
      return response.status(409).json({ error: "You cannot change your own account access." });
    }
    if (user.role === "admin") {
      return response.status(409).json({ error: "The bootstrap administrator cannot be changed through user management." });
    }
    user.role = role;
    user.pharmacy = pharmacyId;
    user.isActive = isActive;
    await user.save();
    await recordAudit({
      actor: request.user.id,
      pharmacy: user.pharmacy,
      action: "user.access_updated",
      entity: "User",
      entityId: user.id,
      details: { role, isActive },
    });
    response.json({ user: manageableUser(user.toObject()) });
  } catch (error) {
    next(error);
  }
});

function publicUser(user) {
  return {
    id: user.id || user._id?.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
    pharmacy: user.pharmacy || null,
  };
}

function manageableUser(user) {
  return {
    id: user.id || user._id?.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
    pharmacy: user.pharmacy?._id?.toString() || user.pharmacy?.toString() || null,
    pharmacyName: user.pharmacy?.name || null,
    isActive: user.isActive,
    createdAt: user.createdAt,
  };
}

function isLoopbackRequest(request) {
  const address = request.socket.remoteAddress;
  return address === "127.0.0.1" || address === "::1" || address === "::ffff:127.0.0.1";
}

export default router;
