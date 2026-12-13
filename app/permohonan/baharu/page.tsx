import Link from "next/link";
import { perluSesi } from "@/lib/auth";
import { query } from "@/lib/db";
import type { Definisi } from "@/lib/rules";

export const dynamic = "force-dynamic";

export default async function Pilih() {
  await perluSesi("PEMOHON");
  const senarai = await query<{ kod: string; definisi: Definisi }>(
    `SELECT DISTINCT ON (jb.id) jb.kod, bv.definisi FROM jenis_bantuan jb JOIN borang_versi bv ON bv.jenis_bantuan_id = jb.id
      WHERE jb.aktif ORDER BY jb.id, bv.versi DESC`);
  return (
    <main>
      <h1>Siapa yang meninggal dunia?</h1>
      <p>Pilih satu. Bantuan Mengurus Jenazah dibayar sekali sahaja bagi setiap kematian.</p>
      {senarai.map(({ kod, definisi: d }) => (
        <Link key={kod} href={`/permohonan/baharu/${kod}`} style={{ textDecoration: "none", color: "inherit" }}>
          <div className="kad" style={{ display: "flex", justifyContent: "space-between", gap: ".6rem", alignItems: "center" }}>
            <strong style={{ fontSize: "1.1rem" }}>{d.ringkasan ?? d.nama}</strong>
            {d.jumlahBantuan && <span className="lencana">RM{d.jumlahBantuan.toLocaleString("ms-MY")}</span>}
          </div>
        </Link>
      ))}
    </main>
  );
}
