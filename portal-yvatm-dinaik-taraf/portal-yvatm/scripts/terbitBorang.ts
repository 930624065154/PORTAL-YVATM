import { readFileSync, readdirSync } from "fs";
import { isDeepStrictEqual } from "util";
import type { Pool } from "pg";

/** Terbitkan versi baharu bagi setiap fail dalam src/rules jika kandungannya berubah. */
export async function terbitBorang(db: Pool) {
  for (const fail of readdirSync("src/rules").filter((f) => f.endsWith(".json"))) {
    const def = JSON.parse(readFileSync("src/rules/" + fail, "utf8"));
    await db.query("INSERT INTO jenis_bantuan (kod, nama) VALUES ($1,$2) ON CONFLICT (kod) DO UPDATE SET nama=EXCLUDED.nama", [def.kod, def.nama]);
    const jb = (await db.query("SELECT id FROM jenis_bantuan WHERE kod=$1", [def.kod])).rows[0].id;
    const terkini = (await db.query("SELECT versi, definisi FROM borang_versi WHERE jenis_bantuan_id=$1 ORDER BY versi DESC LIMIT 1", [jb])).rows[0];
    if (!terkini || !isDeepStrictEqual(terkini.definisi, def)) {
      await db.query("INSERT INTO borang_versi (jenis_bantuan_id, versi, definisi) VALUES ($1,$2,$3)", [jb, (terkini?.versi ?? 0) + 1, JSON.stringify(def)]);
      console.log("Versi borang baharu diterbitkan:", def.kod);
    }
  }
}
