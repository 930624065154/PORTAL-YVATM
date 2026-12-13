import { query } from "./db";
import type { Definisi, Jawapan } from "./rules";

export type KesPenuh = {
  id: number; no_rujukan: string; pemohon_id: number; status: string; jawapan: Jawapan; pegawai_semakan_id: number | null;
  dicipta_pada: Date; status_sejak: Date; definisi: Definisi; pemohon_nama: string; pemohon_telefon: string | null;
};
export type Dokumen = { id: number; jenis_dokumen: string; nama_asal: string; saiz: number; disahkan: boolean | null; dimuat_pada: Date };
export type Sejarah = { dari: string | null; ke: string; nota: string | null; masa: Date; oleh: string | null };

export async function ambilKes(id: number): Promise<KesPenuh | null> {
  const [k] = await query<KesPenuh>(
    `SELECT k.*, bv.definisi, p.nama AS pemohon_nama, p.telefon AS pemohon_telefon
       FROM kes k JOIN borang_versi bv ON bv.id=k.borang_versi_id JOIN pengguna p ON p.id=k.pemohon_id WHERE k.id=$1`, [id]);
  return k ?? null;
}

export const ambilDokumen = (kesId: number) =>
  query<Dokumen>("SELECT id, jenis_dokumen, nama_asal, saiz, disahkan, dimuat_pada FROM dokumen_muatnaik WHERE kes_id=$1 ORDER BY id", [kesId]);

export const ambilSejarah = (kesId: number) =>
  query<Sejarah>(
    `SELECT s.dari, s.ke, s.nota, s.masa, u.nama AS oleh FROM sejarah_status s LEFT JOIN pengguna u ON u.id=s.oleh_id
      WHERE s.kes_id=$1 ORDER BY s.id`, [kesId]);

export const fmtTarikh = (d: Date | string) =>
  new Date(d).toLocaleString("ms-MY", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kuala_Lumpur" });

export function lencanaStatus(s: string) {
  if (["DILULUSKAN", "DIBAYAR", "DITUTUP"].includes(s)) return "ok";
  if (["DITOLAK"].includes(s)) return "bad";
  if (["DIPULANGKAN"].includes(s)) return "warn";
  return "";
}
