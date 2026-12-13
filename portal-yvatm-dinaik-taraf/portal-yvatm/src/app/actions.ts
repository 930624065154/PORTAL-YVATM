"use server";
import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { query } from "@/lib/db";
import { cipta, tamat, sesiSemasa } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { RalatBisnes, sahkanDokumen, tukarStatus } from "@/lib/kes";
import type { Peranan } from "@/lib/workflow";

// Had percubaan log masuk (dalam memori, setiap instans). Produksi berbilang instans: guna Redis.
const percubaan = new Map<string, { n: number; hingga: number }>();
function terhad(kunci: string) {
  const p = percubaan.get(kunci);
  return !!p && p.hingga > Date.now() && p.n >= 5;
}
function gagal(kunci: string) {
  const p = percubaan.get(kunci);
  if (!p || p.hingga < Date.now()) percubaan.set(kunci, { n: 1, hingga: Date.now() + 15 * 60_000 });
  else p.n++;
}

export async function logMasuk(_: { ralat?: string } | undefined, fd: FormData) {
  const pengecam = String(fd.get("pengecam") ?? "").trim().toLowerCase();
  const kata = String(fd.get("kata") ?? "");
  if (terhad(pengecam)) return { ralat: "Terlalu banyak percubaan. Cuba lagi selepas 15 minit." };
  const [p] = await query<{ id: number; nama: string; peranan: Peranan; kata_laluan: string; aktif: boolean }>(
    "SELECT id, nama, peranan, kata_laluan, aktif FROM pengguna WHERE lower(pengecam)=$1", [pengecam]);
  const sah = p ? await bcrypt.compare(kata, p.kata_laluan) : await bcrypt.compare(kata, "$2a$10$invalidinvalidinvalidinvalidinvalidinvalidinvalidinvali");
  if (!p || !sah || !p.aktif) {
    gagal(pengecam);
    await audit(null, "LOG_MASUK_GAGAL", "pengguna", null, { pengecam });
    return { ralat: "No. kad pengenalan atau kata laluan tidak betul." };
  }
  percubaan.delete(pengecam);
  await cipta({ uid: p.id, peranan: p.peranan, nama: p.nama });
  await audit(p.id, "LOG_MASUK", "pengguna", p.id);
  redirect(p.peranan === "PEMOHON" ? "/permohonan" : "/staf");
}

export async function logKeluar() {
  await tamat();
  redirect("/masuk");
}

export async function daftar(_: { ralat?: string } | undefined, fd: FormData) {
  const nama = String(fd.get("nama") ?? "").trim();
  const mykad = String(fd.get("mykad") ?? "").trim();
  const telefon = String(fd.get("telefon") ?? "").trim();
  const kata = String(fd.get("kata") ?? "");
  if (nama.length < 3) return { ralat: "Sila isi nama penuh." };
  if (!/^\d{12}$/.test(mykad)) return { ralat: "No. kad pengenalan mesti 12 angka tanpa sengkang." };
  if (!/^\+?\d[\d\s-]{7,14}$/.test(telefon)) return { ralat: "No. telefon tidak sah." };
  if (kata.length < 8) return { ralat: "Kata laluan sekurang-kurangnya 8 aksara." };
  const ada = await query("SELECT 1 FROM pengguna WHERE pengecam=$1", [mykad]);
  if (ada.length) return { ralat: "No. kad pengenalan ini sudah berdaftar. Sila log masuk." };
  const [p] = await query<{ id: number }>(
    "INSERT INTO pengguna (pengecam, nama, telefon, peranan, kata_laluan) VALUES ($1,$2,$3,'PEMOHON',$4) RETURNING id",
    [mykad, nama, telefon, await bcrypt.hash(kata, 10)]);
  await audit(p.id, "DAFTAR", "pengguna", p.id);
  await cipta({ uid: p.id, peranan: "PEMOHON", nama });
  redirect("/permohonan");
}

function kembali(url: string, ralat?: string, ok?: string): never {
  const u = new URL(url, "http://x");
  if (ralat) u.searchParams.set("ralat", ralat);
  if (ok) u.searchParams.set("ok", ok);
  redirect(u.pathname + u.search);
}

/** Satu tindakan untuk semua peralihan status (pemohon dan staf). Kebenaran disemak dalam tukarStatus. */
export async function tindakan(fd: FormData) {
  const s = await sesiSemasa();
  if (!s) redirect("/masuk");
  const kesId = Number(fd.get("kesId"));
  const ke = String(fd.get("ke"));
  const balik = String(fd.get("balik") ?? "/");
  const bayaran = ke === "DIBAYAR"
    ? { jumlah: Number(fd.get("jumlah")), kaedah: String(fd.get("kaedah") ?? ""), rujukan: String(fd.get("rujukan") ?? "") }
    : undefined;
  let ralat: string | undefined;
  try {
    await tukarStatus(kesId, ke, { uid: s.uid, peranan: s.peranan }, { nota: String(fd.get("nota") ?? ""), bayaran });
  } catch (e) {
    if (e instanceof RalatBisnes) ralat = e.message; else throw e;
  }
  kembali(balik, ralat, ralat ? undefined : "Tindakan berjaya.");
}

export async function sahkanDok(fd: FormData) {
  const s = await sesiSemasa();
  if (!s) redirect("/masuk");
  const balik = String(fd.get("balik") ?? "/");
  let ralat: string | undefined;
  try {
    await sahkanDokumen(Number(fd.get("dokId")), { uid: s.uid, peranan: s.peranan }, fd.get("sah") === "1");
  } catch (e) {
    if (e instanceof RalatBisnes) ralat = e.message; else throw e;
  }
  kembali(balik, ralat);
}
