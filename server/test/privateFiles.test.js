import assert from "node:assert/strict";
import { test } from "node:test";
import { isAllowedFile } from "../src/services/privateFiles.js";

test("private uploads must match an allowed file signature", () => {
  assert.equal(isAllowedFile(Buffer.from("%PDF-1.7"), "application/pdf"), true);
  assert.equal(isAllowedFile(Buffer.from("<svg></svg>"), "image/png"), false);
  assert.equal(isAllowedFile(Buffer.from("not a pdf"), "application/pdf"), false);
  assert.equal(isAllowedFile(Buffer.from([0xff, 0xd8, 0xff, 0x00]), "image/jpeg"), true);
});
