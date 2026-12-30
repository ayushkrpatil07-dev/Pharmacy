import assert from "node:assert/strict";
import { test } from "node:test";
import {
  deleteProductImage,
  isAllowedProductImage,
  readProductImage,
  saveProductImage,
} from "../src/services/productImages.js";

test("product images require a matching JPEG, PNG, or WebP signature", () => {
  const png = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const webp = Buffer.from("RIFF0000WEBP");
  const jpeg = Buffer.from([0xff, 0xd8, 0xff]);

  assert.equal(isAllowedProductImage(png, "image/png"), true);
  assert.equal(isAllowedProductImage(webp, "image/webp"), true);
  assert.equal(isAllowedProductImage(jpeg, "image/jpeg"), true);
  assert.equal(isAllowedProductImage(png, "image/jpeg"), false);
  assert.equal(isAllowedProductImage(Buffer.from("not an image"), "image/png"), false);
});

test("product images can be saved, read, and deleted", async () => {
  const image = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 0]);
  const storageKey = await saveProductImage(image, "image/png");

  try {
    const stored = await readProductImage(storageKey);
    assert.equal(stored.contentType, "image/png");
    assert.deepEqual(stored.buffer, image);
  } finally {
    await deleteProductImage(storageKey);
  }
});
