import "dotenv/config";
import mongoose from "mongoose";
import app from "./app.js";

const port = Number(process.env.PORT) || 4000;
const mongoUri = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/pharmacy_marketplace";

try {
  await mongoose.connect(mongoUri);
  app.listen(port, "0.0.0.0", () => {
    console.log(`PharmaConnect API listening on port ${port}`);
  });
} catch (error) {
  console.error("Could not connect to MongoDB:", error.message);
  process.exit(1);
}
