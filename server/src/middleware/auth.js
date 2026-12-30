import jwt from "jsonwebtoken";
import User from "../models/User.js";

const developmentSecret = "local-development-only-secret-change-before-deploy";
const exampleSecret = "replace-with-a-random-secret-at-least-32-characters";
const configuredSecret = process.env.JWT_SECRET?.trim();
const secret = configuredSecret || developmentSecret;

if (configuredSecret && (configuredSecret.length < 32 || configuredSecret === exampleSecret)) {
  throw new Error("Replace the example JWT_SECRET with a random value of at least 32 characters.");
}

if (process.env.NODE_ENV === "production" && !configuredSecret) {
  throw new Error("Set a strong JWT_SECRET before starting in production.");
}

if (process.env.NODE_ENV !== "production" && secret === developmentSecret) {
  console.warn("Using a development-only JWT secret. Set JWT_SECRET before deployment.");
}

export const sessionCookie = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax",
  path: "/",
  maxAge: 8 * 60 * 60 * 1000,
};

export const createToken = (user) => {
  return jwt.sign({ sub: user.id }, secret, { expiresIn: "8h" });
};

export const requireAuth = async (request, response, next) => {
  const token = request.cookies?.session;
  if (!token) return response.status(401).json({ error: "Sign in to continue." });

  try {
    const payload = jwt.verify(token, secret);
    const user = await User.findOne({ _id: payload.sub, isActive: true })
      .select("name email role pharmacy")
      .lean();
    if (!user) return response.status(401).json({ error: "Your session is no longer active." });
    request.user = { ...user, id: user._id.toString() };
    next();
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError || error instanceof jwt.TokenExpiredError) {
      return response.status(401).json({ error: "Your session has expired. Sign in again." });
    }
    next(error);
  }
};

export const allowRoles = (...roles) => {
  return (request, response, next) => {
    if (!request.user) return response.status(401).json({ error: "Sign in to continue." });
    if (!roles.includes(request.user.role)) {
      return response.status(403).json({ error: "You do not have permission to perform this action." });
    }
    next();
  };
};

export const pharmacyScope = (request, requestedId) => {
  if (request.user.role === "admin") return requestedId || request.user.pharmacy;
  if (!request.user.pharmacy) return null;
  if (requestedId && requestedId.toString() !== request.user.pharmacy.toString()) return null;
  return request.user.pharmacy;
};
