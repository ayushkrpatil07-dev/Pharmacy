import assert from "node:assert/strict";
import { after, test } from "node:test";
import mongoose from "mongoose";
import request from "supertest";
import app from "../src/app.js";

after(async () => {
  await mongoose.disconnect();
});

test("health endpoint reports API status and MongoDB connection state", async () => {
  const response = await request(app).get("/api/health");

  assert.equal(response.status, 200);
  assert.equal(response.body.status, "ok");
  assert.ok(["connected", "disconnected"].includes(response.body.database));
});

test("medicine endpoint rejects malformed pharmacy identifiers", async () => {
  const response = await request(app).get("/api/medicines?pharmacyId=not-an-id");

  assert.equal(response.status, 400);
  assert.match(response.body.error, /valid identifier/i);
});
