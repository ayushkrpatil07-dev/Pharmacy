import assert from "node:assert/strict";
import { after, test } from "node:test";
import mongoose from "mongoose";
import request from "supertest";
import app from "../src/app.js";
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

test("pharmacy coordinates are limited to valid latitude and longitude ranges", async () => {
  const pharmacy = new Pharmacy({
    slug: "coordinate-test",
    name: "Coordinate Test Pharmacy",
    latitude: 18.5204,
    longitude: 73.8567,
  });
  const invalidPharmacy = new Pharmacy({
    slug: "invalid-coordinate-test",
    name: "Invalid Coordinate Pharmacy",
    latitude: 95,
    longitude: 181,
  });

  await pharmacy.validate();
  await assert.rejects(invalidPharmacy.validate(), (error) => {
    assert.ok(error.errors.latitude);
    assert.ok(error.errors.longitude);
    return true;
  });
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
