import { createHash, randomBytes } from "crypto";
import { mkdir, readFile, writeFile } from "fs/promises";
import path from "path";

// Storan fail pada cakera. Antara muka sama boleh digantikan dengan S3 (MinIO/R2) kemudian.
const akar = () => path.resolve(/*turbopackIgnore: true*/ process.env.STORAGE_DIR ?? "./storage");

export const JENIS_DIBENARKAN: Record<string, string> = {
  "application/pdf": "pdf",
  "image/jpeg": "jpg",
  "image/png": "png",
};
export const SAIZ_MAKS = 5 * 1024 * 1024;

/** Semak tanda awal fail supaya jenis sebenar sepadan dengan jenis yang dinyatakan. */
export function jenisSebenar(buf: Buffer): string | null {
  if (buf.subarray(0, 5).toString("latin1") === "%PDF-") return "application/pdf";
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "image/jpeg";
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  return null;
}

export async function simpanFail(buf: Buffer, mime: string) {
  const kunci = randomBytes(16).toString("hex") + "." + JENIS_DIBENARKAN[mime];
  await mkdir(akar(), { recursive: true });
  await writeFile(path.join(/*turbopackIgnore: true*/ akar(), kunci), buf, { mode: 0o600 });
  return { kunci, hash: createHash("sha256").update(buf).digest("hex") };
}

export async function bacaFail(kunci: string) {
  if (!/^[a-f0-9]{32}\.(pdf|jpg|png)$/.test(kunci)) throw new Error("Kunci tidak sah");
  return readFile(path.join(/*turbopackIgnore: true*/ akar(), kunci));
}
// TODO produksi: imbasan virus (ClamAV) sebelum simpanFail, dan pautan muat turun bertempoh jika guna S3.
