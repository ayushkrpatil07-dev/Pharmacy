import { randomUUID } from "node:crypto";
import { chmod, mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const directory = path.resolve(
  process.env.PRIVATE_UPLOAD_DIR || path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../private-uploads"),
);
const signatures = {
  "application/pdf": (buffer) => buffer.subarray(0, 5).toString() === "%PDF-",
  "image/jpeg": (buffer) => buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff,
  "image/png": (buffer) => buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])),
};

export const isAllowedFile = (buffer, contentType) => {
  return Boolean(signatures[contentType]?.(buffer));
};

export const savePrivateFile = async (buffer) => {
  await mkdir(directory, { recursive: true, mode: 0o700 });
  await chmod(directory, 0o700);
  const storageKey = `${randomUUID()}.bin`;
  await writeFile(path.join(directory, storageKey), buffer, { flag: "wx", mode: 0o600 });
  return storageKey;
};

export const readPrivateFile = async (storageKey) => {
  validateStorageKey(storageKey);
  return readFile(path.join(directory, storageKey));
};

export const deletePrivateFile = async (storageKey) => {
  validateStorageKey(storageKey);
  try {
    await unlink(path.join(directory, storageKey));
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
};

const validateStorageKey = (storageKey) => {
  if (!/^[\da-f-]{36}\.bin$/i.test(storageKey)) {
    const error = new Error("Invalid private file key.");
    error.status = 400;
    throw error;
  }
};
