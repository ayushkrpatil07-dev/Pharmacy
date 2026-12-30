import { randomUUID } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const directory = path.resolve(
  process.env.PRODUCT_IMAGE_DIR || path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../product-images"),
);
const contentTypes = {
  jpg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
};

export const isAllowedProductImage = (buffer, contentType) => {
  if (contentType === "image/jpeg") {
    return buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (contentType === "image/png") {
    return buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  }
  return contentType === "image/webp" &&
    buffer.length >= 12 &&
    buffer.toString("ascii", 0, 4) === "RIFF" &&
    buffer.toString("ascii", 8, 12) === "WEBP";
};

export const saveProductImage = async (buffer, contentType) => {
  const extension = Object.entries(contentTypes).find(([, type]) => type === contentType)?.[0];
  if (!extension || !isAllowedProductImage(buffer, contentType)) {
    const error = new Error("Upload a valid JPEG, PNG, or WebP medicine image.");
    error.status = 400;
    throw error;
  }
  await mkdir(directory, { recursive: true, mode: 0o755 });
  const storageKey = `${randomUUID()}.${extension}`;
  await writeFile(path.join(directory, storageKey), buffer, { flag: "wx", mode: 0o644 });
  return storageKey;
};

export const readProductImage = async (storageKey) => {
  const extension = validateStorageKey(storageKey);
  return { buffer: await readFile(path.join(directory, storageKey)), contentType: contentTypes[extension] };
};

export const deleteProductImage = async (storageKey) => {
  validateStorageKey(storageKey);
  try {
    await unlink(path.join(directory, storageKey));
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
};

const validateStorageKey = (storageKey) => {
  const match = typeof storageKey === "string" && /^[\da-f-]{36}\.(jpg|png|webp)$/i.exec(storageKey);
  if (!match) {
    const error = new Error("Invalid product image key.");
    error.status = 400;
    throw error;
  }
  return match[1];
};
