import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { dokumenWajib, semakKelayakan, sahkanJawapan, medanTerlihat, bersihkanJawapan, type Definisi } from "../src/lib/rules";
import { bolehPeralih, tindakanTersedia } from "../src/lib/workflow";

const def: Definisi = JSON.parse(readFileSync("src/rules/bmj-anak.json", "utf8"));
const HARI_INI = new Date("2026-12-13T00:00:00Z");

const asas = {
  nama_pemohon: "Ahmad", mykad_pemohon: "800101015555", alamat: "Kg Baru", telefon: "0123456789",
  pertalian: "veteran", nama_gemulah: "Aisyah", mykad_gemulah: "150101015555", tarikh_meninggal: "2026-06-01",
  hubungan_anak: "sah", umur_anak: 11, oku: "tidak", perakuan: "ya",
};

test("kes asas: 6 dokumen wajib, tiada akuan belajar atau kad OKU", () => {
  const d = dokumenWajib(def, asas);
  assert.equal(d.length, 6);
  assert.ok(d.includes("akuan_bersumpah") && d.includes("sijil_lahir"));
  assert.ok(!d.includes("akuan_belajar") && !d.includes("kad_oku"));
});

test("anak 19 tahun masih belajar: akuan belajar diperlukan dan soalan belajar terlihat", () => {
  const j = { ...asas, umur_anak: 19, masih_belajar: "ya" };
  assert.ok(medanTerlihat(def, j).some((m) => m.id === "masih_belajar"));
  assert.ok(dokumenWajib(def, j).includes("akuan_belajar"));
  assert.deepEqual(semakKelayakan(def, j, HARI_INI), []);
});

test("anak 11 tahun: soalan masih belajar disembunyikan dan dibuang daripada jawapan", () => {
  const j = { ...asas, masih_belajar: "ya" };
  assert.ok(!medanTerlihat(def, j).some((m) => m.id === "masih_belajar"));
  assert.equal("masih_belajar" in bersihkanJawapan(def, j), false);
});

test("anak OKU berumur 30: layak dan perlu kad OKU", () => {
  const j = { ...asas, umur_anak: 30, oku: "ya" };
  assert.deepEqual(semakKelayakan(def, j, HARI_INI), []);
  assert.ok(dokumenWajib(def, j).includes("kad_oku"));
});

test("tidak layak: kematian sebelum 10 Okt 2010", () => {
  assert.equal(semakKelayakan(def, { ...asas, tarikh_meninggal: "2010-10-09" }, HARI_INI).filter((m) => m.includes("2010")).length, 1);
  assert.equal(semakKelayakan(def, { ...asas, tarikh_meninggal: "2010-10-10" }, HARI_INI).filter((m) => m.includes("2010")).length, 0);
});

test("tidak layak: lebih 1 tahun dari tarikh kematian", () => {
  assert.equal(semakKelayakan(def, { ...asas, tarikh_meninggal: "2025-12-12" }, HARI_INI).length, 1);
  assert.equal(semakKelayakan(def, { ...asas, tarikh_meninggal: "2025-12-14" }, HARI_INI).length, 0);
});

test("tidak layak: umur 22 bukan OKU, dan umur 19 tidak belajar", () => {
  assert.equal(semakKelayakan(def, { ...asas, umur_anak: 22 }, HARI_INI).length, 1);
  assert.equal(semakKelayakan(def, { ...asas, umur_anak: 19, masih_belajar: "tidak" }, HARI_INI).length, 1);
});

test("tidak layak: hubungan lain-lain", () => {
  assert.equal(semakKelayakan(def, { ...asas, hubungan_anak: "lain" }, HARI_INI).length, 1);
});

test("pengesahan: medan wajib, pilihan, MyKad, emel pilihan", () => {
  assert.deepEqual(sahkanJawapan(def, asas), {});
  const r = sahkanJawapan(def, { ...asas, mykad_pemohon: "800101-01-5555", emel: "salah", perakuan: "tidak", pertalian: "x" });
  assert.deepEqual(Object.keys(r).sort(), ["emel", "mykad_pemohon", "perakuan", "pertalian"]);
});

test("aliran kerja: siapa boleh buat apa", () => {
  assert.ok(bolehPeralih("DRAF", "DIHANTAR", "PEMOHON"));
  assert.ok(!bolehPeralih("DRAF", "DIHANTAR", "SEMAKAN"));
  assert.ok(!bolehPeralih("DIHANTAR", "DILULUSKAN", "KELULUSAN"));
  assert.ok(bolehPeralih("MENUNGGU_KELULUSAN", "DILULUSKAN", "KELULUSAN"));
  assert.ok(!bolehPeralih("DILULUSKAN", "DIBAYAR", "SEMAKAN"));
  assert.equal(tindakanTersedia("DIBAYAR", "SEMAKAN").length, 0);
});

// ---- BMJ 02 (pasangan) dan BMJ 01 (pesara)
const pasangan: Definisi = JSON.parse(readFileSync("src/rules/bmj-pasangan.json", "utf8"));
const pesara: Definisi = JSON.parse(readFileSync("src/rules/bmj-pesara.json", "utf8"));
const asasP = { nama_pemohon: "Siti", mykad_pemohon: "800101015555", alamat: "KL", telefon: "0123456789", nama_gemulah: "Ali", mykad_gemulah: "500101015555",
  tarikh_meninggal: "2026-10-01", kahwin_perkhidmatan: "ya", veteran_hidup: "ya", pertalian: "veteran", perakuan: "ya" };

test("BMJ 02: veteran (balu/duda) memerlukan sijil nikah, anak memerlukan surat beranak", () => {
  assert.deepEqual(sahkanJawapan(pasangan, asasP), {});
  assert.deepEqual(semakKelayakan(pasangan, asasP, HARI_INI), []);
  assert.ok(dokumenWajib(pasangan, asasP).includes("sijil_nikah"));
  const anak = { ...asasP, veteran_hidup: "tidak", pertalian: "anak" };
  assert.deepEqual(semakKelayakan(pasangan, anak, HARI_INI), []);
  const d = dokumenWajib(pasangan, anak);
  assert.ok(d.includes("surat_beranak") && !d.includes("sijil_nikah") && d.includes("akuan_bersumpah"));
});

test("BMJ 02: tidak layak jika tidak dikahwini semasa perkhidmatan atau penerima salah", () => {
  assert.equal(semakKelayakan(pasangan, { ...asasP, kahwin_perkhidmatan: "tidak" }, HARI_INI).length, 1);
  assert.equal(semakKelayakan(pasangan, { ...asasP, pertalian: "anak" }, HARI_INI).length, 1); // veteran masih hidup
  assert.equal(semakKelayakan(pasangan, { ...asasP, veteran_hidup: "tidak" }, HARI_INI).length, 1); // veteran sudah tiada
});

const asasS = { nama_pemohon: "Balu", mykad_pemohon: "600101015555", pertalian: "balu_duda", jantina: "perempuan", umur_pemohon: 60, alamat: "KL",
  telefon: "0123456789", cara_bayaran: "kredit_bank", nama_gemulah: "Pesara", no_tentera_gemulah: "123", pangkat_terakhir: "Sarjan", umur_gemulah: 65,
  tarikh_meninggal: "2026-09-01", berpencen: "ya", ada_balu: "ya", perakuan: "ya" };

test("BMJ 01: balu + kredit bank -> sijil nikah dan akaun bank; jumlah RM3,000", () => {
  assert.equal(pesara.jumlahBantuan, 3000);
  assert.deepEqual(sahkanJawapan(pesara, asasS), {});
  assert.deepEqual(semakKelayakan(pesara, asasS, HARI_INI), []);
  const d = dokumenWajib(pesara, asasS);
  assert.ok(d.includes("sijil_nikah") && d.includes("akaun_bank") && d.includes("akuan_bersumpah"));
});

test("BMJ 01: bayaran cek tidak memerlukan akaun bank; anak memerlukan sijil lahir dan sijil mati ibu", () => {
  const j = { ...asasS, cara_bayaran: "cek_ambil", pertalian: "anak", umur_pemohon: 30, ada_balu: "tidak" };
  const d = dokumenWajib(pesara, j);
  assert.ok(!d.includes("akaun_bank") && !d.includes("sijil_nikah") && d.includes("sijil_lahir") && d.includes("sijil_mati_ibu"));
  assert.deepEqual(semakKelayakan(pesara, j, HARI_INI), []);
});

test("BMJ 01: tidak layak bukan pencen, ada balu (anak memohon), anak bawah 19, sebelum 15 Okt 2010", () => {
  assert.equal(semakKelayakan(pesara, { ...asasS, berpencen: "tidak" }, HARI_INI).length, 1);
  assert.equal(semakKelayakan(pesara, { ...asasS, pertalian: "anak", umur_pemohon: 30 }, HARI_INI).length, 1);
  assert.equal(semakKelayakan(pesara, { ...asasS, pertalian: "anak", umur_pemohon: 17, ada_balu: "tidak" }, HARI_INI).length, 1);
  assert.ok(semakKelayakan(pesara, { ...asasS, tarikh_meninggal: "2010-10-12" }, HARI_INI).some((m) => m.includes("15 Oktober 2010")));
});

test("BMJ 01: saudara dengan waris tidak menuntut memerlukan surat pengesahan", () => {
  const j = { ...asasS, pertalian: "saudara", ada_balu: "tidak", waris_lain_tidak_menuntut: "ya" };
  assert.ok(dokumenWajib(pesara, j).includes("surat_tidak_menuntut"));
  assert.ok(medanTerlihat(pesara, asasS).every((m) => m.id !== "waris_lain_tidak_menuntut"));
});
