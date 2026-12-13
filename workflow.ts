// Mesin keadaan aliran kerja. Satu sumber kebenaran bagi peralihan status dan siapa yang boleh.
export type Peranan = "PEMOHON" | "SEMAKAN" | "KELULUSAN" | "KEWANGAN" | "ADMIN" | "JURUAUDIT";

export const STATUS_LABEL: Record<string, string> = {
  DRAF: "Draf",
  DIHANTAR: "Dihantar",
  DALAM_SEMAKAN: "Dalam semakan",
  DIPULANGKAN: "Dipulangkan",
  MENUNGGU_KELULUSAN: "Menunggu kelulusan",
  DILULUSKAN: "Diluluskan",
  DITOLAK: "Ditolak",
  DIBAYAR: "Dibayar",
  DITUTUP: "Ditutup",
};

type Peralihan = { dari: string; ke: string; peranan: Peranan[]; perluNota?: boolean };

export const PERALIHAN: Peralihan[] = [
  { dari: "DRAF", ke: "DIHANTAR", peranan: ["PEMOHON"] },
  { dari: "DIHANTAR", ke: "DALAM_SEMAKAN", peranan: ["SEMAKAN"] },
  { dari: "DALAM_SEMAKAN", ke: "DIPULANGKAN", peranan: ["SEMAKAN"], perluNota: true },
  { dari: "DALAM_SEMAKAN", ke: "MENUNGGU_KELULUSAN", peranan: ["SEMAKAN"] },
  { dari: "DIPULANGKAN", ke: "DIHANTAR", peranan: ["PEMOHON"] },
  { dari: "MENUNGGU_KELULUSAN", ke: "DILULUSKAN", peranan: ["KELULUSAN"] },
  { dari: "MENUNGGU_KELULUSAN", ke: "DITOLAK", peranan: ["KELULUSAN"], perluNota: true },
  { dari: "DILULUSKAN", ke: "DIBAYAR", peranan: ["KEWANGAN"] },
  { dari: "DIBAYAR", ke: "DITUTUP", peranan: ["KEWANGAN"] },
  { dari: "DITOLAK", ke: "DITUTUP", peranan: ["KELULUSAN", "ADMIN"] },
];

export function cariPeralihan(dari: string, ke: string) {
  return PERALIHAN.find((p) => p.dari === dari && p.ke === ke);
}

export function bolehPeralih(dari: string, ke: string, peranan: Peranan): boolean {
  const p = cariPeralihan(dari, ke);
  return !!p && p.peranan.includes(peranan);
}

/** Tindakan yang tersedia kepada peranan pada status tertentu. */
export function tindakanTersedia(status: string, peranan: Peranan) {
  return PERALIHAN.filter((p) => p.dari === status && p.peranan.includes(peranan));
}

export const MESEJ_NOTIFIKASI: Record<string, string> = {
  DIHANTAR: "Permohonan {rujukan} telah diterima. Kami akan menyemaknya.",
  DALAM_SEMAKAN: "Permohonan {rujukan} sedang disemak oleh pegawai.",
  DIPULANGKAN: "Permohonan {rujukan} dipulangkan. Sila lengkapkan dokumen dan hantar semula.",
  MENUNGGU_KELULUSAN: "Permohonan {rujukan} telah disemak dan menunggu kelulusan.",
  DILULUSKAN: "Permohonan {rujukan} diluluskan. Bayaran sedang diproses.",
  DITOLAK: "Permohonan {rujukan} tidak berjaya. Sila lihat sebab di portal.",
  DIBAYAR: "Bayaran bagi permohonan {rujukan} telah dibuat ke akaun anda.",
};

/** Lebih daripada tempoh ini tanpa tindakan dianggap tertunggak (boleh ditetapkan oleh admin kemudian). */
export const HARI_TERTUNGGAK = 3;
