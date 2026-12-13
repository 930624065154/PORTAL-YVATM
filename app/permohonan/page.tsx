import Link from "next/link";
import { perluSesi } from "@/lib/auth";
import { query } from "@/lib/db";
import { STATUS_LABEL } from "@/lib/workflow";
import { fmtTarikh, lencanaStatus } from "@/lib/papar";

export const dynamic = "force-dynamic";

export default async function Senarai() {
  const s = await perluSesi("PEMOHON");
  const kes = await query<{ id: number; no_rujukan: string; status: string; dicipta_pada: Date }>(
    "SELECT id, no_rujukan, status, dicipta_pada FROM kes WHERE pemohon_id=$1 ORDER BY id DESC", [s.uid]);
  return (
    <main>
      <h1>Salam, {s.nama}</h1>
      <Link className="btn penuh" href="/permohonan/baharu">Mohon Bantuan Mengurus Jenazah</Link>
      <h2>Permohonan saya</h2>
      {kes.length === 0 && <p>Anda belum membuat sebarang permohonan.</p>}
      {kes.map((k) => (
        <Link key={k.id} href={`/permohonan/${k.id}`} style={{ textDecoration: "none", color: "inherit" }}>
          <div className="kad" style={{ display: "flex", justifyContent: "space-between", gap: ".5rem", flexWrap: "wrap" }}>
            <div><strong>{k.no_rujukan}</strong><br /><span className="kecil">{fmtTarikh(k.dicipta_pada)}</span></div>
            <span className={`lencana ${lencanaStatus(k.status)}`}>{STATUS_LABEL[k.status]}</span>
          </div>
        </Link>
      ))}
    </main>
  );
}
