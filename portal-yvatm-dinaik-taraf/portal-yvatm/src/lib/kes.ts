import type { PoolClient } from "pg";
import { randomBytes } from "crypto";
import { transaksi, query } from "./db";
import { audit } from "./audit";
import { cariPeralihan, MESEJ_NOTIFIKASI, type Peranan } from "./workflow";
import { bersihkanJawapan, dokumenKurang, dokumenWajib, sahkanJawapan, semakKelayakan, type Definisi, type Jawapan } from "./rules";

export class RalatBisnes extends Error {}

export type Pelaku = { uid: number; peranan: Peranan };

export async function definisiAktif(kod: string) {
  const r = await query<{ id: number; definisi: Definisi }>(
    `SELECT bv.id, bv.definisi FROM borang_versi bv JOIN jenis_bantuan jb ON jb.id = bv.jenis_bantuan_id
     WHERE jb.kod = $1 AND jb.aktif ORDER BY bv.versi DESC LIMIT 1`,
    [kod],
  );
  if (!r[0]) throw new RalatBisnes("Jenis bantuan tidak ditemui.");
  return r[0];
}

export async function ciptaKes(pemohonId: number, kod: string, jawapan: Jawapan) {
  const bv = await definisiAktif(kod);
  const bersih = bersihkanJawapan(bv.definisi, jawapan);
  const ralat = sahkanJawapan(bv.definisi, bersih);
  if (Object.keys(ralat).length) throw new RalatBisnes("Sila semak jawapan anda.");
  const tidakLayak = semakKelayakan(bv.definisi, bersih);
  if (tidakLayak.length) throw new RalatBisnes(tidakLayak.join(" "));
  return transaksi(async (c) => {
    const r = await c.query(
      "INSERT INTO kes (no_rujukan, pemohon_id, borang_versi_id, jawapan) VALUES ($1,$2,$3,$4) RETURNING id",
      ["TMP-" + randomBytes(6).toString("hex"), pemohonId, bv.id, JSON.stringify(bersih)],
    );
    const id: number = r.rows[0].id;
    await c.query(
      "UPDATE kes SET no_rujukan = $2 || '-' || to_char(now(),'YYYY') || '-' || lpad(id::text,5,'0') WHERE id = $1",
      [id, bv.definisi.awalan ?? "BMJ"],
    );
    await c.query("INSERT INTO sejarah_status (kes_id, dari, ke, oleh_id) VALUES ($1,NULL,'DRAF',$2)", [id, pemohonId]);
    await audit(pemohonId, "CIPTA", "kes", id, null, c);
    return id;
  });
}

export async function kemaskiniJawapan(kesId: number, pemohonId: number, jawapan: Jawapan) {
  return transaksi(async (c) => {
    const k = await kunciKes(c, kesId);
    if (k.pemohon_id !== pemohonId) throw new RalatBisnes("Tiada akses.");
    if (!["DRAF", "DIPULANGKAN"].includes(k.status)) throw new RalatBisnes("Kes tidak boleh diubah pada status ini.");
    const def = await definisiKes(c, k.borang_versi_id);
    const bersih = bersihkanJawapan(def, jawapan);
    if (Object.keys(sahkanJawapan(def, bersih)).length) throw new RalatBisnes("Sila semak jawapan anda.");
    await c.query("UPDATE kes SET jawapan=$2, dikemas_kini=now() WHERE id=$1", [kesId, JSON.stringify(bersih)]);
    await audit(pemohonId, "KEMAS_KINI_JAWAPAN", "kes", kesId, null, c);
  });
}

async function kunciKes(c: PoolClient, id: number) {
  const r = await c.query("SELECT * FROM kes WHERE id=$1 FOR UPDATE", [id]);
  if (!r.rows[0]) throw new RalatBisnes("Kes tidak ditemui.");
  return r.rows[0] as {
    id: number; no_rujukan: string; pemohon_id: number; borang_versi_id: number; status: string;
    jawapan: Jawapan; pegawai_semakan_id: number | null;
  };
}

async function definisiKes(c: PoolClient, bvId: number): Promise<Definisi> {
  const r = await c.query("SELECT definisi FROM borang_versi WHERE id=$1", [bvId]);
  return r.rows[0].definisi;
}

export type Tambahan = { nota?: string; bayaran?: { jumlah: number; kaedah: string; rujukan: string } };

export async function tukarStatus(kesId: number, ke: string, pelaku: Pelaku, t: Tambahan = {}) {
  return transaksi(async (c) => {
    const k = await kunciKes(c, kesId);
    const p = cariPeralihan(k.status, ke);
    if (!p || !p.peranan.includes(pelaku.peranan)) throw new RalatBisnes("Tindakan ini tidak dibenarkan.");
    if (pelaku.peranan === "PEMOHON" && k.pemohon_id !== pelaku.uid) throw new RalatBisnes("Tiada akses.");
    const nota = t.nota?.trim();
    if (p.perluNota && !nota) throw new RalatBisnes("Sila nyatakan sebab.");

    if (ke === "DIHANTAR") {
      const def = await definisiKes(c, k.borang_versi_id);
      if (Object.keys(sahkanJawapan(def, k.jawapan)).length) throw new RalatBisnes("Maklumat borang belum lengkap.");
      const dok = await c.query("SELECT DISTINCT jenis_dokumen FROM dokumen_muatnaik WHERE kes_id=$1", [kesId]);
      const kurang = dokumenKurang(def, k.jawapan, dok.rows.map((r) => r.jenis_dokumen));
      if (kurang.length) throw new RalatBisnes("Dokumen wajib belum lengkap: " + kurang.map((d) => def.dokumen[d] ?? d).join(", "));
    }
    if (ke === "DALAM_SEMAKAN") {
      await c.query("UPDATE kes SET pegawai_semakan_id=$2 WHERE id=$1", [kesId, pelaku.uid]);
    }
    if (ke === "MENUNGGU_KELULUSAN") {
      if (k.pegawai_semakan_id !== pelaku.uid) throw new RalatBisnes("Hanya pegawai yang mengambil kes ini boleh menyelesaikan semakan.");
      const def = await definisiKes(c, k.borang_versi_id);
      const dok = await c.query("SELECT jenis_dokumen, disahkan FROM dokumen_muatnaik WHERE kes_id=$1", [kesId]);
      for (const wajib of dokumenWajib(def, k.jawapan)) {
        const ok = dok.rows.some((d) => d.jenis_dokumen === wajib && d.disahkan === true);
        if (!ok) throw new RalatBisnes(`Dokumen belum disahkan: ${def.dokumen[wajib] ?? wajib}`);
      }
    }
    if (ke === "DIPULANGKAN" && k.pegawai_semakan_id !== pelaku.uid) {
      throw new RalatBisnes("Hanya pegawai yang mengambil kes ini boleh memulangkannya.");
    }
    if (ke === "DILULUSKAN" || ke === "DITOLAK") {
      if (k.pegawai_semakan_id === pelaku.uid) throw new RalatBisnes("Pegawai yang menyemak tidak boleh meluluskan kes yang sama.");
    }
    if (ke === "DIBAYAR") {
      const b = t.bayaran;
      if (!b || !(b.jumlah > 0) || !b.kaedah.trim() || !b.rujukan.trim()) throw new RalatBisnes("Maklumat bayaran tidak lengkap.");
      await c.query("INSERT INTO bayaran (kes_id, jumlah, kaedah, rujukan, oleh_id) VALUES ($1,$2,$3,$4,$5)", [
        kesId, b.jumlah, b.kaedah.trim(), b.rujukan.trim(), pelaku.uid,
      ]);
    }

    await c.query("UPDATE kes SET status=$2, status_sejak=now(), dikemas_kini=now() WHERE id=$1", [kesId, ke]);
    await c.query("INSERT INTO sejarah_status (kes_id, dari, ke, oleh_id, nota) VALUES ($1,$2,$3,$4,$5)", [
      kesId, k.status, ke, pelaku.uid, nota ?? null,
    ]);
    const templat = MESEJ_NOTIFIKASI[ke];
    if (templat) {
      await c.query("INSERT INTO notifikasi (kes_id, saluran, templat, mesej) VALUES ($1,'SMS',$2,$3)", [
        kesId, ke, templat.replace("{rujukan}", k.no_rujukan),
      ]);
    }
    await audit(pelaku.uid, "TUKAR_STATUS", "kes", kesId, { dari: k.status, ke, nota }, c);
  });
}

export async function sahkanDokumen(dokId: number, pelaku: Pelaku, sah: boolean) {
  if (pelaku.peranan !== "SEMAKAN") throw new RalatBisnes("Tidak dibenarkan.");
  return transaksi(async (c) => {
    const r = await c.query(
      `SELECT d.kes_id, k.status, k.pegawai_semakan_id FROM dokumen_muatnaik d JOIN kes k ON k.id=d.kes_id WHERE d.id=$1 FOR UPDATE OF d`,
      [dokId],
    );
    const d = r.rows[0];
    if (!d) throw new RalatBisnes("Dokumen tidak ditemui.");
    if (d.status !== "DALAM_SEMAKAN" || d.pegawai_semakan_id !== pelaku.uid) {
      throw new RalatBisnes("Ambil kes ini untuk semakan dahulu.");
    }
    await c.query("UPDATE dokumen_muatnaik SET disahkan=$2 WHERE id=$1", [dokId, sah]);
    await audit(pelaku.uid, sah ? "SAHKAN_DOKUMEN" : "TOLAK_DOKUMEN", "dokumen", dokId, null, c);
  });
}
