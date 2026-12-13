import { query } from "./db";
import { HARI_TERTUNGGAK } from "./workflow";

export type Statistik = { mengikutStatus: Record<string, number>; tertunggak: number; bayaranBulanIni: number; jumlahBayaranBulanIni: number; masa: string };

export async function ambilStatistik(): Promise<Statistik> {
  const [rows, tt, by] = await Promise.all([
    query<{ status: string; n: string }>("SELECT status, count(*) n FROM kes WHERE status<>'DRAF' GROUP BY status"),
    query<{ n: string }>(
      `SELECT count(*) n FROM kes WHERE status IN ('DIHANTAR','DALAM_SEMAKAN') AND status_sejak < now() - ($1 || ' days')::interval`, [String(HARI_TERTUNGGAK)]),
    query<{ n: string; jumlah: string | null }>(
      "SELECT count(*) n, sum(jumlah) jumlah FROM bayaran WHERE date_trunc('month', tarikh_bayar) = date_trunc('month', CURRENT_DATE)"),
  ]);
  return {
    mengikutStatus: Object.fromEntries(rows.map((r) => [r.status, Number(r.n)])),
    tertunggak: Number(tt[0].n),
    bayaranBulanIni: Number(by[0].n),
    jumlahBayaranBulanIni: Number(by[0].jumlah ?? 0),
    masa: new Date().toISOString(),
  };
}
