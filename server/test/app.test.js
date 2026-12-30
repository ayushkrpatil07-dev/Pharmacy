import assert from "node:assert/strict";
import { after, test } from "node:test";
import mongoose from "mongoose";
import request from "supertest";
import app from "../src/app.js";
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

test("medicine catalogue requires an authenticated session", async () => {
  const response = await request(app).get("/api/medicines?pharmacyId=not-an-id");

  assert.equal(response.status, 401);
});

test("medicine search analytics require an authenticated customer", async () => {
  const response = await request(app).post("/api/medicine-searches").send({ query: "para" });

  assert.equal(response.status, 401);
});

test("pharmacy directory requires an authenticated session", async () => {
  const response = await request(app).get("/api/pharmacies");

  assert.equal(response.status, 401);
});

test("customer registration requires a valid name, email, and long password", async () => {
  const response = await request(app).post("/api/auth/register").send({
    name: "A",
    email: "not-an-email",
    password: "short",
  });

  assert.equal(response.status, 400);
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

test("enquiries require a signed-in customer", async () => {
  const response = await request(app).post("/api/enquiries").send({
    name: "Demo",
    email: "invalid",
    message: "Hello",
  });

  assert.equal(response.status, 401);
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
