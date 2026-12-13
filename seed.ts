import "./env";
import bcrypt from "bcryptjs";
import { pool } from "../src/lib/db";
import { terbitBorang } from "./terbitBorang";

// Data contoh untuk pembangunan sahaja. Jangan guna kata laluan ini di produksi.
const KATA_LALUAN = "Demo#12345";

async function main() {
  if (process.env.NODE_ENV === "production" && process.env.SEED_DEMO !== "1") {
    throw new Error("Seed akaun demo dilarang di produksi (tetapkan SEED_DEMO=1 jika benar-benar perlu).");
  }
  const db = pool();
  await terbitBorang(db);

  const hash = await bcrypt.hash(KATA_LALUAN, 10);
  const akaun: [string, string, string, string][] = [
    ["800101015555", "Ahmad bin Ali (pemohon contoh)", "0123456789", "PEMOHON"],
    ["semakan@yvatm.test", "Pegawai Semakan", "", "SEMAKAN"],
    ["semakan2@yvatm.test", "Pegawai Semakan 2", "", "SEMAKAN"],
    ["kelulusan@yvatm.test", "Pegawai Kelulusan", "", "KELULUSAN"],
    ["kewangan@yvatm.test", "Pegawai Kewangan", "", "KEWANGAN"],
    ["admin@yvatm.test", "Admin Sistem", "", "ADMIN"],
    ["juruaudit@yvatm.test", "Juruaudit", "", "JURUAUDIT"],
  ];
  for (const [id, nama, tel, peranan] of akaun) {
    await db.query(
      "INSERT INTO pengguna (pengecam, nama, telefon, peranan, kata_laluan) VALUES ($1,$2,$3,$4,$5) ON CONFLICT (pengecam) DO NOTHING",
      [id, nama, tel || null, peranan, hash],
    );
  }
  console.log("Seed selesai. Kata laluan demo:", KATA_LALUAN);
  await db.end();
}
main().catch((e) => { console.error(e); process.exit(1); });
