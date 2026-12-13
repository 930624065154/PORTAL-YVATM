# Portal Yayasan Veteran ATM (MVP)

Tiga jenis **Bantuan Mengurus Jenazah**: BMJ 03 (anak veteran, RM1,500), BMJ 02 (pasangan veteran, RM1,500), BMJ 01 (pesara berpencen, RM3,000).
Next.js 14 (App Router) + PostgreSQL. Peraturan borang ialah konfigurasi JSON, bukan kod.

## Jalankan (pembangunan)
```bash
docker compose up -d db            # atau guna PostgreSQL sendiri
cp .env.example .env               # tetapkan SESSION_SECRET (>= 32 aksara)
npm install
npm run migrate && npm run seed    # skema + borang + akaun demo (kata laluan: Demo#12345)
npm run dev                        # http://localhost:3000
npm test                           # ujian enjin peraturan dan aliran kerja
npm run build && npm start && npm run e2e   # ujian hujung ke hujung (port 3100 dalam skrip; ubah B jika perlu)
```
Akaun demo: pemohon `800101015555`; staf `semakan@`, `semakan2@`, `kelulusan@`, `kewangan@`, `admin@`, `juruaudit@yvatm.test`.
Produksi: `docker compose up` (jangan seed akaun demo).

## Struktur
- `src/rules/bmj-anak.json`, `bmj-pasangan.json`, `bmj-pesara.json`: medan borang, dokumen wajib, syarat kelayakan, jumlah bantuan (RM1,500). Diterbitkan sebagai versi baharu oleh `npm run seed`.
- `src/lib/rules.ts` enjin peraturan (sama di pelayar dan pelayan). `workflow.ts` mesin keadaan dan peranan. `kes.ts` semua perubahan status dalam satu transaksi (+ audit, sejarah, notifikasi).
- `db/schema.sql` skema. `log_audit` tidak boleh diubah/dipadam (trigger). `pg_notify` memacu papan pemuka SSE.

## Belum siap (perlu sebelum produksi)
1. **OTP SMS** untuk log masuk pemohon dan **MFA staf**: kini hanya kata laluan.
2. **Gateway SMS/WhatsApp**: notifikasi hanya ditulis ke jadual `notifikasi` (status DALAM_BARISAN).
3. **Imbasan virus** fail dan storan S3/MinIO: kini cakera tempatan (`storage.ts`).
4. **Penyulitan lajur** untuk No. kad pengenalan dan bank; dasar tempoh simpanan; ujian penembusan.
5. Skrin admin (urus pengguna, terbit versi borang), pemadaman fail oleh pemohon, lupa kata laluan, had percubaan log masuk berbilang instans (kini dalam memori).
6. Pengesahan syarat yang tidak dapat disemak sistem: anak daripada perkahwinan semasa perkhidmatan, status veteran. Pegawai menyemak melalui dokumen.

## Pemasangan produksi (pelayan Ubuntu + Docker)
```bash
cp .env.prod.example .env && nano .env            # DOMAIN, DB_PASSWORD, SESSION_SECRET
docker compose -f docker-compose.prod.yml up -d --build   # HTTPS automatik; migrasi dan borang dijalankan semasa mula
docker compose -f docker-compose.prod.yml exec app npm run pengguna -- admin@yayasan.my "Nama" ADMIN
docker compose -f docker-compose.prod.yml exec -T db pg_dump -U yvatm yvatm > sandaran.sql   # sandaran
```
Jangan jalankan `npm run seed` di produksi (akaun demo). Fail pemasangan ini belum diuji dengan Docker sebenar; uji pada pelayan ujian dahulu.
