import cors from "cors";
import express from "express";
import Medicine from "./models/Medicine.js";
import Pharmacy from "./models/Pharmacy.js";

const app = express();

app.use(cors({ origin: process.env.CLIENT_ORIGIN || "http://localhost:5173" }));
app.use(express.json({ limit: "10kb" }));

app.get("/api/health", (_request, response) => {
  response.json({
    status: "ok",
    database: Medicine.db.readyState === 1 ? "connected" : "disconnected",
  });
});

app.get("/api/pharmacies", async (request, response, next) => {
  try {
    const filter = { isActive: true };
    if (typeof request.query.city === "string" && request.query.city.trim()) {
      filter.city = new RegExp(`^${escapeRegex(request.query.city.trim())}$`, "i");
    }
    const data = await Pharmacy.find(filter).select("name city area").sort({ name: 1 }).lean();
    response.json({ data });
  } catch (error) {
    next(error);
  }
});

app.get("/api/medicines", async (request, response, next) => {
  try {
    const filter = { isActive: true, stock: { $gt: 0 } };
    if (typeof request.query.category === "string" && request.query.category.trim()) {
      filter.category = request.query.category.trim();
    }
    if (typeof request.query.pharmacyId === "string" && request.query.pharmacyId.trim()) {
      if (!/^[\da-f]{24}$/i.test(request.query.pharmacyId.trim())) {
        return response.status(400).json({ error: "pharmacyId must be a valid identifier." });
      }
      filter.pharmacy = request.query.pharmacyId.trim();
    }

    const term = typeof request.query.q === "string" ? request.query.q.trim() : "";
    if (term) {
      const safeTerm = escapeRegex(term.slice(0, 100));
      filter.$or = [
        { name: { $regex: safeTerm, $options: "i" } },
        { genericName: { $regex: safeTerm, $options: "i" } },
      ];
    }

    const data = await Medicine.find(filter)
      .populate({ path: "pharmacy", match: { isActive: true }, select: "name city area" })
      .select("name genericName category strength price requiresPrescription pharmacy")
      .sort({ name: 1 })
      .limit(100)
      .lean();
    response.json({ data: data.filter((medicine) => medicine.pharmacy) });
  } catch (error) {
    next(error);
  }
});

app.use((error, _request, response, _next) => {
  console.error(error);
  response.status(500).json({ error: "An unexpected server error occurred." });
});

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export default app;
