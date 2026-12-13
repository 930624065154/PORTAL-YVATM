import Link from "next/link";
import { perluSesi } from "@/lib/auth";
import { query } from "@/lib/db";
import { ambilStatistik } from "@/lib/statistik";
import { HARI_TERTUNGGAK, STATUS_LABEL, type Peranan } from "@/lib/workflow";
import { fmtTarikh, lencanaStatus } from "@/lib/papar";
import Papan from "./Papan";

export const dynamic = "force-dynamic";
const LALAI: Partial<Record<Peranan, string>> = { SEMAKAN: "DIHANTAR", KELULUSAN: "MENUNGGU_KELULUSAN", KEWANGAN: "DILULUSKAN" };

export default async function Staf({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const s = await perluSesi("SEMAKAN", "KELULUSAN", "KEWANGAN", "ADMIN", "JURUAUDIT");
  const sp = await searchParams;
  const status = sp.status && sp.status in STATUS_LABEL ? sp.status : (LALAI[s.peranan] ?? "");
  const [stat, kes] = await Promise.all([
    ambilStatistik(),
    query<{ id: number; no_rujukan: string; status: string; status_sejak: Date; pemohon_nama: string; jenis: string }>(
      `SELECT k.id, k.no_rujukan, k.status, k.status_sejak, p.nama AS pemohon_nama, bv.definisi->>'ringkasan' AS jenis FROM kes k JOIN pengguna p ON p.id=k.pemohon_id JOIN borang_versi bv ON bv.id=k.borang_versi_id
        WHERE k.status <> 'DRAF' AND ($1 = '' OR k.status = $1) ORDER BY k.status_sejak ASC LIMIT 100`, [status]),
  ]);
  return (
    <main className="lebar">
      <h1>Papan pemuka</h1>
      <Papan awal={stat} hari={HARI_TERTUNGGAK} />
      <h2>Senarai kes {status ? `: ${STATUS_LABEL[status]}` : ""}</h2>
      <p className="kecil">{status && <Link href="/staf?status=">Papar semua status</Link>} Kes paling lama menunggu dipaparkan dahulu.</p>
      <table>
        <thead><tr><th>No. rujukan</th><th>Jenis</th><th>Pemohon</th><th>Status</th><th>Sejak</th></tr></thead>
        <tbody>
          {kes.length === 0 && <tr><td colSpan={5}>Tiada kes.</td></tr>}
          {kes.map((k) => (
            <tr key={k.id}>
              <td><Link href={`/staf/kes/${k.id}`}><strong>{k.no_rujukan}</strong></Link></td>
              <td className="kecil">{k.jenis}</td><td>{k.pemohon_nama}</td>
              <td><span className={`lencana ${lencanaStatus(k.status)}`}>{STATUS_LABEL[k.status]}</span></td>
              <td className="kecil">{fmtTarikh(k.status_sejak)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </main>
  );
}
