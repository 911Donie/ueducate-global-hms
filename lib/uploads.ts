import { promises as fs } from "node:fs";
import path from "node:path";
import type { ResourceFile } from "./types";

/**
 * Documents attached to resources are stored on disk under data/uploads/<resourceId>/<fileId>.
 * The original file name is kept only in the database, so nothing a user names
 * ever becomes part of a path on the server.
 */
const UPLOAD_DIR = path.join(process.cwd(), "data", "uploads");

export { DOCUMENT_TYPES, MAX_DOCUMENTS, MAX_DOCUMENT_BYTES, MAX_TOTAL_BYTES, extensionOf, formatBytes } from "./constants";

const SAFE_ID = /^[0-9a-f-]{36}$/;
const dirFor = (resourceId: string) => {
  if (!SAFE_ID.test(resourceId)) throw new Error("Bad resource id");
  return path.join(UPLOAD_DIR, resourceId);
};

export async function saveResourceFiles(resourceId: string, files: { meta: ResourceFile; data: Buffer }[]) {
  const dir = dirFor(resourceId);
  await fs.mkdir(dir, { recursive: true });
  await Promise.all(files.map(({ meta, data }) => fs.writeFile(path.join(dir, meta.id), data)));
}

export async function readResourceFile(resourceId: string, fileId: string): Promise<Buffer | null> {
  if (!SAFE_ID.test(fileId)) return null;
  try {
    return await fs.readFile(path.join(dirFor(resourceId), fileId));
  } catch {
    return null;
  }
}

export async function removeResourceFiles(resourceId: string) {
  if (!SAFE_ID.test(resourceId)) return;
  await fs.rm(dirFor(resourceId), { recursive: true, force: true });
}
