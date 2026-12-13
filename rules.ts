// Enjin peraturan: menilai medan terlihat, pengesahan jawapan, kelayakan dan dokumen wajib.
// Dijalankan di pelayar (paparan segera) dan di pelayan (pengesahan akhir).

type Op = { kurangDari?: number; lebihDari?: number; sama?: string | number; bukan?: string | number; sebelum?: string; lewatTahun?: number };
export type Syarat = Record<string, string | number | Op>;

export type Pilihan = { nilai: string; label: string };
export type Medan = {
  id: string;
  label: string;
  jenis: "teks" | "mykad" | "tarikh" | "nombor" | "pilihan" | "telefon" | "emel" | "perakuan";
  wajib?: boolean; // lalai: wajib
  pilihan?: Pilihan[];
  min?: number;
  max?: number;
  tunjukJika?: Syarat;
};
export type Peraturan = { jika: Syarat; wajibDokumen: string[] };
export type Kelayakan = { jika: Syarat; mesej: string };
export type Definisi = {
  kod: string;
  nama: string;
  awalan?: string;
  ringkasan?: string;
  sumber?: string;
  jumlahBantuan?: number;
  medan: Medan[];
  dokumen: Record<string, string>;
  peraturan: Peraturan[];
  kelayakan?: Kelayakan[];
};
export type Jawapan = Record<string, string | number | undefined>;

export function padan(syarat: Syarat, jawapan: Jawapan, hariIni: Date = new Date()): boolean {
  return Object.entries(syarat).every(([kunci, jangka]) => {
    const nilai = jawapan[kunci];
    if (nilai === undefined || nilai === "") return false;
    if (typeof jangka !== "object") return String(nilai) === String(jangka);
    if (jangka.sama !== undefined && String(nilai) !== String(jangka.sama)) return false;
    if (jangka.bukan !== undefined && String(nilai) === String(jangka.bukan)) return false;
    if (jangka.kurangDari !== undefined || jangka.lebihDari !== undefined) {
      const n = Number(nilai);
      if (Number.isNaN(n)) return false;
      if (jangka.kurangDari !== undefined && !(n < jangka.kurangDari)) return false;
      if (jangka.lebihDari !== undefined && !(n > jangka.lebihDari)) return false;
    }
    if (jangka.sebelum !== undefined || jangka.lewatTahun !== undefined) {
      const s = String(nilai);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
      if (jangka.sebelum !== undefined && !(s < jangka.sebelum)) return false;
      if (jangka.lewatTahun !== undefined) {
        const had = new Date(hariIni);
        had.setUTCFullYear(had.getUTCFullYear() - jangka.lewatTahun);
        if (!(new Date(s + "T00:00:00Z") < had)) return false;
      }
    }
    return true;
  });
}

export function medanTerlihat(def: Definisi, jawapan: Jawapan): Medan[] {
  return def.medan.filter((m) => !m.tunjukJika || padan(m.tunjukJika, jawapan));
}

export function dokumenWajib(def: Definisi, jawapan: Jawapan): string[] {
  const set = new Set<string>();
  for (const p of def.peraturan) if (padan(p.jika, jawapan)) p.wajibDokumen.forEach((d) => set.add(d));
  return [...set];
}

/** Mesej tidak layak yang sepadan dengan jawapan semasa. Kosong bermakna tiada halangan. */
export function semakKelayakan(def: Definisi, jawapan: Jawapan, hariIni: Date = new Date()): string[] {
  return (def.kelayakan ?? []).filter((k) => padan(k.jika, jawapan, hariIni)).map((k) => k.mesej);
}

export function sahkanMedan(m: Medan, nilai: unknown): string | null {
  const kosong = nilai === undefined || nilai === null || String(nilai).trim() === "";
  if (kosong) return m.wajib === false ? null : "Sila isi ruangan ini.";
  const s = String(nilai).trim();
  switch (m.jenis) {
    case "mykad":
      return /^\d{12}$/.test(s) ? null : "No. kad pengenalan mesti 12 angka tanpa sengkang.";
    case "telefon":
      return /^\+?\d[\d\s-]{7,14}$/.test(s) ? null : "No. telefon tidak sah.";
    case "emel":
      return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s) ? null : "Alamat emel tidak sah.";
    case "perakuan":
      return s === "ya" ? null : "Sila tandakan perakuan.";
    case "tarikh": {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return "Tarikh tidak sah.";
      const d = new Date(s + "T00:00:00Z");
      if (Number.isNaN(d.getTime())) return "Tarikh tidak sah.";
      if (d.getTime() > Date.now()) return "Tarikh tidak boleh pada masa hadapan.";
      return null;
    }
    case "nombor": {
      const n = Number(s);
      if (Number.isNaN(n)) return "Sila masukkan nombor.";
      if (m.min !== undefined && n < m.min) return `Nilai minimum ${m.min}.`;
      if (m.max !== undefined && n > m.max) return `Nilai maksimum ${m.max}.`;
      return null;
    }
    case "pilihan":
      return m.pilihan?.some((p) => p.nilai === s) ? null : "Sila pilih salah satu.";
    default:
      return s.length <= 200 ? null : "Terlalu panjang.";
  }
}

/** Pulangkan ralat mengikut id medan; kosong bermakna sah. Hanya medan terlihat disemak. */
export function sahkanJawapan(def: Definisi, jawapan: Jawapan): Record<string, string> {
  const ralat: Record<string, string> = {};
  for (const m of medanTerlihat(def, jawapan)) {
    const r = sahkanMedan(m, jawapan[m.id]);
    if (r) ralat[m.id] = r;
  }
  return ralat;
}

/** Buang jawapan bagi medan yang tidak terlihat atau tidak dikenali, dan kosongkan nilai kosong. */
export function bersihkanJawapan(def: Definisi, jawapan: Jawapan): Jawapan {
  const terlihat = new Set(medanTerlihat(def, jawapan).map((m) => m.id));
  const bersih: Jawapan = {};
  for (const [k, v] of Object.entries(jawapan)) {
    if (!terlihat.has(k)) continue;
    const nilai = typeof v === "string" ? v.trim() : v;
    if (nilai !== "" && nilai !== undefined) bersih[k] = nilai;
  }
  return bersih;
}

export function dokumenKurang(def: Definisi, jawapan: Jawapan, dimuatNaik: string[]): string[] {
  const ada = new Set(dimuatNaik);
  return dokumenWajib(def, jawapan).filter((d) => !ada.has(d));
}
