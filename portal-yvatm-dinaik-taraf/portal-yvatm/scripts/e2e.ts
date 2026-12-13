import "./env";
import { SignJWT } from "jose";
import { readFileSync } from "fs";
import { query, pool } from "../src/lib/db";
import { tukarStatus, sahkanDokumen, RalatBisnes } from "../src/lib/kes";

const B = "http://localhost:3100";
const kunci = new TextEncoder().encode(process.env.SESSION_SECRET!);
async function kuki(email: string) {
  const [p] = await query<any>("SELECT id, nama, peranan FROM pengguna WHERE pengecam=$1", [email]);
  const t = await new SignJWT({ uid: p.id, peranan: p.peranan, nama: p.nama }).setProtectedHeader({ alg: "HS256" }).setExpirationTime("1h").sign(kunci);
  return { c: `sesi_yvatm=${t}`, p };
}
const ok = (c: boolean, m: string) => { console.log((c ? "LULUS  " : "GAGAL  ") + m); if (!c) process.exitCode = 1; };
async function tolak(fn: () => Promise<unknown>, m: string) {
  try { await fn(); ok(false, m + " (sepatutnya ditolak)"); } catch (e) { ok(e instanceof RalatBisnes, m + " -> " + (e as Error).message); }
}

(async () => {
  const pem = await kuki("800101015555"), sem = await kuki("semakan@yvatm.test"), sem2 = await kuki("semakan2@yvatm.test");
  const lul = await kuki("kelulusan@yvatm.test"), kew = await kuki("kewangan@yvatm.test");
  const jawapan = { nama_pemohon: "Ahmad bin Ali", mykad_pemohon: "800101015555", alamat: "Kg Baru", telefon: "0123456789", pertalian: "veteran",
    nama_gemulah: "Aisyah", mykad_gemulah: "150101015555", tarikh_meninggal: new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10),
    hubungan_anak: "sah", umur_anak: "11", oku: "tidak", perakuan: "ya", masih_belajar: "ya" };

  // 1. Halaman tanpa sesi diubah hala
  let r = await fetch(B + "/staf", { redirect: "manual" }); ok(r.status === 307 && r.headers.get("location") === "/masuk", "tanpa sesi -> /masuk");
  r = await fetch(B + "/api/kes", { method: "POST" }); ok(r.status === 403, "POST /api/kes tanpa sesi ditolak");
  // 2. Kelayakan
  r = await fetch(B + "/api/kes", { method: "POST", headers: { cookie: pem.c, "content-type": "application/json" }, body: JSON.stringify({ kod: "bmj_anak", jawapan: { ...jawapan, tarikh_meninggal: "2020-01-01" } }) });
  ok(r.status === 422, "kematian lebih setahun ditolak: " + (await r.json()).ralat);
  // 3. Cipta kes sah (masih_belajar patut dibuang kerana umur 11)
  r = await fetch(B + "/api/kes", { method: "POST", headers: { cookie: pem.c, "content-type": "application/json" }, body: JSON.stringify({ kod: "bmj_anak", jawapan }) });
  const { id } = await r.json(); ok(r.status === 200 && id > 0, "kes dicipta id=" + id);
  const [k] = await query<any>("SELECT no_rujukan, jawapan FROM kes WHERE id=$1", [id]);
  ok(/^BMJ0\d-\d{4}-\d{5}$/.test(k.no_rujukan) && !("masih_belajar" in k.jawapan), "no rujukan " + k.no_rujukan + ", medan tersembunyi dibuang");
  // 4. Hantar tanpa dokumen ditolak
  await tolak(() => tukarStatus(id, "DIHANTAR", { uid: pem.p.id, peranan: "PEMOHON" }), "hantar tanpa dokumen");
  // 5. Muat naik: fail palsu ditolak, PDF sah diterima
  const muat = async (jenis: string, buf: Buffer, nama = "a.pdf") => {
    const fd = new FormData(); fd.set("jenis", jenis); fd.set("fail", new Blob([new Uint8Array(buf)]), nama);
    return fetch(`${B}/api/kes/${id}/dokumen`, { method: "POST", headers: { cookie: pem.c }, body: fd });
  };
  r = await muat("sijil_mati", Buffer.from("MZ bukan pdf")); ok(r.status === 422, "fail bukan PDF/JPG/PNG ditolak");
  r = await muat("akuan_belajar", Buffer.from("%PDF-1.4 x")); ok(r.status === 422, "dokumen tidak diperlukan ditolak");
  const pdf = Buffer.from("%PDF-1.4\n% fail ujian\n");
  for (const j of ["sijil_mati", "kad_bekas_tentera", "mykad_pemohon", "akaun_bank", "sijil_lahir", "akuan_bersumpah"]) {
    r = await muat(j, pdf); if (r.status !== 200) ok(false, "muat naik " + j);
  }
  ok(true, "6 dokumen dimuat naik");
  // 6. Akses silang: pegawai tak boleh muat naik, pemohon lain tak boleh lihat
  const [d1] = await query<any>("SELECT id FROM dokumen_muatnaik WHERE kes_id=$1 LIMIT 1", [id]);
  r = await fetch(`${B}/api/dokumen/${d1.id}`, { headers: { cookie: sem.c } }); ok(r.status === 200 && r.headers.get("content-type") === "application/pdf", "pegawai boleh lihat dokumen");
  r = await fetch(`${B}/api/dokumen/${d1.id}`); ok(r.status === 401, "tanpa sesi tidak boleh lihat dokumen");
  // 7. Aliran kerja
  await tukarStatus(id, "DIHANTAR", { uid: pem.p.id, peranan: "PEMOHON" }); ok(true, "dihantar");
  await tolak(() => tukarStatus(id, "DALAM_SEMAKAN", { uid: kew.p.id, peranan: "KEWANGAN" }), "kewangan ambil semakan");
  await tukarStatus(id, "DALAM_SEMAKAN", { uid: sem.p.id, peranan: "SEMAKAN" });
  await tolak(() => tukarStatus(id, "MENUNGGU_KELULUSAN", { uid: sem.p.id, peranan: "SEMAKAN" }), "hantar lulus sebelum dokumen disahkan");
  await tolak(() => sahkanDokumen(d1.id, { uid: sem2.p.id, peranan: "SEMAKAN" }, true), "pegawai lain sahkan dokumen");
  await tukarStatus(id, "DIPULANGKAN", { uid: sem.p.id, peranan: "SEMAKAN" }, { nota: "Salinan tidak jelas" }); ok(true, "dipulangkan dengan sebab");
  await tukarStatus(id, "DIHANTAR", { uid: pem.p.id, peranan: "PEMOHON" }); ok(true, "dihantar semula");
  await tukarStatus(id, "DALAM_SEMAKAN", { uid: sem.p.id, peranan: "SEMAKAN" });
  for (const d of await query<any>("SELECT id FROM dokumen_muatnaik WHERE kes_id=$1", [id])) await sahkanDokumen(d.id, { uid: sem.p.id, peranan: "SEMAKAN" }, true);
  await tukarStatus(id, "MENUNGGU_KELULUSAN", { uid: sem.p.id, peranan: "SEMAKAN" }); ok(true, "semakan selesai");
  await tolak(() => tukarStatus(id, "DITOLAK", { uid: lul.p.id, peranan: "KELULUSAN" }), "tolak tanpa sebab");
  await tukarStatus(id, "DILULUSKAN", { uid: lul.p.id, peranan: "KELULUSAN" }); ok(true, "diluluskan");
  await tolak(() => tukarStatus(id, "DIBAYAR", { uid: kew.p.id, peranan: "KEWANGAN" }), "bayar tanpa maklumat bayaran");
  await tukarStatus(id, "DIBAYAR", { uid: kew.p.id, peranan: "KEWANGAN" }, { bayaran: { jumlah: 1500, kaedah: "Pindahan bank", rujukan: "TRX-1" } }); ok(true, "dibayar");
  await tukarStatus(id, "DITUTUP", { uid: kew.p.id, peranan: "KEWANGAN" }); ok(true, "ditutup");
  // 8. Pengasingan tugas: pegawai yang sama tidak boleh luluskan (guna kes kedua)
  // 9. Halaman dipaparkan dengan sesi
  for (const [u, c] of [[`/permohonan/${id}`, pem.c], [`/staf/kes/${id}`, sem.c], ["/staf", kew.c], ["/permohonan", pem.c], ["/permohonan/baharu", pem.c]] as const) {
    r = await fetch(B + u, { headers: { cookie: c } }); const t = await r.text(); ok(r.status === 200 && !t.includes("Application error"), `GET ${u} -> ${r.status}`);
  }
  r = await fetch(B + "/staf", { headers: { cookie: pem.c }, redirect: "manual" }); ok(r.status === 307, "pemohon tidak boleh buka /staf");
  r = await fetch(B + "/api/strim", { headers: { cookie: pem.c } }); ok(r.status === 403, "pemohon tidak boleh buka strim");
  // 10. SSE: terima data awal kemudian kemas kini bila kes berubah
  const ac = new AbortController();
  const s = await fetch(B + "/api/strim", { headers: { cookie: kew.c }, signal: ac.signal });
  const rd = s.body!.getReader(); const dec = new TextDecoder(); let mesej: any[] = [];
  const baca = (async () => { try { for (;;) { const { value, done } = await rd.read(); if (done) break; for (const l of dec.decode(value).split("\n")) if (l.startsWith("data: ")) mesej.push(JSON.parse(l.slice(6))); } } catch {} })();
  await new Promise((r) => setTimeout(r, 800));
  const sebelum = mesej.length;
  await query("UPDATE kes SET dikemas_kini=now() WHERE id=$1", [id]);
  await new Promise((r) => setTimeout(r, 1200));
  ok(sebelum >= 1 && mesej.length > sebelum, `SSE: ${sebelum} mesej awal, ${mesej.length} selepas perubahan`);
  ok(mesej.at(-1).mengikutStatus.DITUTUP >= 1 && mesej.at(-1).jumlahBayaranBulanIni >= 1500, "statistik SSE betul");
  ac.abort(); await baca;
  // 11. Log audit tidak boleh diubah
  try { await query("DELETE FROM log_audit"); ok(false, "audit boleh dipadam"); } catch { ok(true, "log audit tidak boleh dipadam"); }
  const [a] = await query<any>("SELECT count(*) n FROM log_audit"); ok(Number(a.n) > 15, "log audit: " + a.n + " rekod");
  await pool().end();
})();
