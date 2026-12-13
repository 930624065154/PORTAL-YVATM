import "./env";
import { randomBytes } from "crypto";
import bcrypt from "bcryptjs";
import { pool } from "../src/lib/db";

// Guna: npm run pengguna -- <emel atau No. KP> "<Nama>" <PERANAN>
// Kata laluan dijana rawak dan dipaparkan sekali sahaja.
const PERANAN = ["SEMAKAN", "KELULUSAN", "KEWANGAN", "ADMIN", "JURUAUDIT"];
async function main() {
  const [pengecam, nama, peranan] = process.argv.slice(2);
  if (!pengecam || !nama || !PERANAN.includes(peranan ?? "")) {
    console.error(`Guna: npm run pengguna -- <emel> "<Nama>" <${PERANAN.join("|")}>`);
    process.exit(1);
  }
  const kata = randomBytes(9).toString("base64url");
  const r = await pool().query(
    "INSERT INTO pengguna (pengecam, nama, peranan, kata_laluan) VALUES ($1,$2,$3,$4) ON CONFLICT (pengecam) DO NOTHING RETURNING id",
    [pengecam.toLowerCase(), nama, peranan, await bcrypt.hash(kata, 12)]);
  if (!r.rowCount) { console.error("Pengguna ini sudah wujud."); process.exit(1); }
  console.log(`Akaun dicipta.\n  Log masuk : ${pengecam.toLowerCase()}\n  Kata laluan: ${kata}\nSimpan kata laluan ini sekarang; ia tidak akan dipaparkan lagi.`);
  await pool().end();
}
main().catch((e) => { console.error(e); process.exit(1); });
