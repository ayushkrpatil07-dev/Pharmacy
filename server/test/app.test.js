import assert from "node:assert/strict";
import { after, test } from "node:test";
import mongoose from "mongoose";
import request from "supertest";
import app from "../src/app.js";
import Hospital from "../src/models/Hospital.js";
import Lab from "../src/models/Lab.js";
import Medicine from "../src/models/Medicine.js";
import Pharmacy from "../src/models/Pharmacy.js";
import User from "../src/models/User.js";

after(async () => {
  await mongoose.disconnect();
});

test("health endpoint reports API status and MongoDB connection state", async () => {
  const response = await request(app).get("/api/health");

  assert.equal(response.status, 200);
  assert.equal(response.body.status, "ok");
  assert.ok(["connected", "disconnected"].includes(response.body.database));
});

test("public medicine catalogue validates optional pharmacy filters without sign-in", async () => {
  const response = await request(app).get("/api/medicines?pharmacyId=not-an-id");

  assert.equal(response.status, 400);
});

test("public search analytics reject too-short queries without sign-in", async () => {
  const response = await request(app).post("/api/medicine-searches").send({ query: "x" });

  assert.equal(response.status, 400);
});

test("public medicine image route validates ids without sign-in", async () => {
  const response = await request(app).get("/api/medicines/not-an-id/image");

  assert.equal(response.status, 400);
});

test("customer registration endpoint is removed", async () => {
  const response = await request(app).post("/api/auth/register").send({
    name: "Demo",
    email: "customer@example.test",
    password: "a-secure-password-123",
  });

  assert.equal(response.status, 404);
});

test("staff operations require an authenticated session", async () => {
  const response = await request(app).get("/api/operations/dashboard");

  assert.equal(response.status, 401);
});

test("hospital and lab admin operations require an authenticated session", async () => {
  const [hospitalList, hospitalResponse, labList, labResponse] = await Promise.all([
    request(app).get("/api/operations/hospitals"),
    request(app).post("/api/operations/hospitals").send({ name: "Example Hospital" }),
    request(app).get("/api/operations/labs"),
    request(app).post("/api/operations/labs").send({ name: "Example Lab" }),
  ]);

  assert.equal(hospitalList.status, 401);
  assert.equal(hospitalResponse.status, 401);
  assert.equal(labList.status, 401);
  assert.equal(labResponse.status, 401);
});

test("session endpoint reports an anonymous session without returning an authorization error", async () => {
  const response = await request(app).get("/api/auth/me");

  assert.equal(response.status, 200);
  assert.equal(response.body.user, null);
});

test("public enquiries validate their required fields without sign-in", async () => {
  const response = await request(app).post("/api/enquiries").send({
    name: "Demo",
    email: "invalid",
    message: "Hello",
  });

  assert.equal(response.status, 400);
});

test("public prescription submission requires contact details, consent, and an image", async () => {
  const response = await request(app).post("/api/prescriptions").send({});

  assert.equal(response.status, 400);
});

test("admin user management requires an authenticated session", async () => {
  const response = await request(app).get("/api/auth/users");

  assert.equal(response.status, 401);
});

test("the administrator role has a database-level singleton index", () => {
  const hasAdminSingletonIndex = User.schema.indexes().some(([keys, options]) =>
    keys.adminSlot === 1 &&
    options.unique === true &&
    options.partialFilterExpression?.role === "admin");

  assert.equal(hasAdminSingletonIndex, true);
});

test("medical-store products accept meaningful categories without medicine expiry dates", async () => {
  const product = new Medicine({
    sku: "TEST-THERMOMETER",
    pharmacy: new mongoose.Types.ObjectId(),
    productType: "store_product",
    name: "Digital Thermometer",
    category: "Medical devices",
    price: 180,
    stock: 5,
    usesSimpleInventory: true,
  });

  await product.validate();
});

test("pharmacy, hospital, and lab profiles only store plain addresses", async () => {
  for (const Model of [Pharmacy, Hospital, Lab]) {
    assert.equal(Model.schema.path("latitude"), undefined);
    assert.equal(Model.schema.path("longitude"), undefined);
  }
});

test("hospital records support doctor fees, diagnostic services, and room charges", async () => {
  const hospital = new Hospital({
    name: "Example Hospital",
    address: "Pune, Maharashtra",
    doctorName: "Dr. Example",
    doctorEducation: "Medical graduate",
    doctorDegree: "MBBS",
    firstVisitFee: 500,
    followUpFee: 250,
    diagnostics: [{ name: "ECG", fee: 300, resultTime: "Same day" }],
    roomCharges: [
      { name: "ICU", fee: 5000 },
      { name: "Private room", fee: 2500 },
    ],
  });
  const invalidHospital = new Hospital({
    name: "Invalid Hospital",
    address: "Pune, Maharashtra",
    diagnostics: [{ name: "ECG", fee: 300, resultTime: "" }],
    roomCharges: [{ name: "ICU", fee: -1 }],
  });

  await hospital.validate();
  await assert.rejects(invalidHospital.validate());
});

test("hospital records enforce one active listing with a partial unique index", () => {
  const hasHospitalSingletonIndex = Hospital.schema.indexes().some(([keys, options]) =>
    keys.singletonKey === 1 &&
    options.unique === true &&
    options.partialFilterExpression?.singletonKey === "primary" &&
    options.partialFilterExpression?.isActive === true);

  assert.equal(hasHospitalSingletonIndex, true);
});

test("lab records require test fees and expected result times", async () => {
  const lab = new Lab({
    name: "Example Lab",
    address: "Pune, Maharashtra",
    tests: [{ name: "Complete Blood Count", fee: 350, resultTime: "Same day" }],
  });
  const invalidLab = new Lab({
    name: "Invalid Lab",
    address: "Pune, Maharashtra",
    tests: [{ name: "Complete Blood Count", fee: -1, resultTime: "" }],
  });

  await lab.validate();
  await assert.rejects(invalidLab.validate());
});

test("pharmacy creation requires an authenticated administrator", async () => {
  const response = await request(app).post("/api/operations/pharmacies").send({
    slug: "real-pharmacy-pune",
    name: "Real Pharmacy",
    city: "Pune",
    area: "Kothrud",
  });

  assert.equal(response.status, 401);
});

test("first-admin web setup is disabled in production", async () => {
  const previousNodeEnv = process.env.NODE_ENV;
  process.env.NODE_ENV = "production";
  try {
    const response = await request(app).post("/api/auth/admin-setup").send({
      name: "Administrator",
      email: "admin@example.test",
      password: "a-secure-password-123",
    });

    assert.equal(response.status, 403);
  } finally {
    if (previousNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previousNodeEnv;
  }
});
