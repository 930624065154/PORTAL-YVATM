-- Skema teras Portal Yayasan Veteran ATM (MVP: Khairat Kematian)
CREATE TABLE IF NOT EXISTS pengguna (
  id            SERIAL PRIMARY KEY,
  pengecam      TEXT UNIQUE NOT NULL,           -- No. MyKad (pemohon) atau emel (staf)
  nama          TEXT NOT NULL,
  telefon       TEXT,
  peranan       TEXT NOT NULL CHECK (peranan IN ('PEMOHON','SEMAKAN','KELULUSAN','KEWANGAN','ADMIN','JURUAUDIT')),
  kata_laluan   TEXT NOT NULL,
  aktif         BOOLEAN NOT NULL DEFAULT TRUE,
  dicipta_pada  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS jenis_bantuan (
  id     SERIAL PRIMARY KEY,
  kod    TEXT UNIQUE NOT NULL,
  nama   TEXT NOT NULL,
  aktif  BOOLEAN NOT NULL DEFAULT TRUE
);

-- Peraturan borang bersyarat (JSON) mengikut versi. Admin menerbitkan versi baharu.
CREATE TABLE IF NOT EXISTS borang_versi (
  id               SERIAL PRIMARY KEY,
  jenis_bantuan_id INT NOT NULL REFERENCES jenis_bantuan(id),
  versi            INT NOT NULL,
  definisi         JSONB NOT NULL,
  dicipta_pada     TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (jenis_bantuan_id, versi)
);

CREATE TABLE IF NOT EXISTS kes (
  id               SERIAL PRIMARY KEY,
  no_rujukan       TEXT UNIQUE NOT NULL,
  pemohon_id       INT NOT NULL REFERENCES pengguna(id),
  borang_versi_id  INT NOT NULL REFERENCES borang_versi(id),
  status           TEXT NOT NULL DEFAULT 'DRAF',
  jawapan          JSONB NOT NULL DEFAULT '{}',
  pegawai_semakan_id INT REFERENCES pengguna(id),
  dicipta_pada     TIMESTAMPTZ NOT NULL DEFAULT now(),
  dikemas_kini     TIMESTAMPTZ NOT NULL DEFAULT now(),
  status_sejak     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS kes_status_idx ON kes(status);
CREATE INDEX IF NOT EXISTS kes_pemohon_idx ON kes(pemohon_id);

CREATE TABLE IF NOT EXISTS dokumen_muatnaik (
  id             SERIAL PRIMARY KEY,
  kes_id         INT NOT NULL REFERENCES kes(id) ON DELETE CASCADE,
  jenis_dokumen  TEXT NOT NULL,
  nama_asal      TEXT NOT NULL,
  mime           TEXT NOT NULL,
  saiz           INT NOT NULL,
  kunci_storan   TEXT NOT NULL,
  hash_sha256    TEXT NOT NULL,
  disahkan       BOOLEAN,                       -- NULL = belum disemak
  dimuat_pada    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS dok_kes_idx ON dokumen_muatnaik(kes_id);

CREATE TABLE IF NOT EXISTS sejarah_status (
  id        SERIAL PRIMARY KEY,
  kes_id    INT NOT NULL REFERENCES kes(id) ON DELETE CASCADE,
  dari      TEXT,
  ke        TEXT NOT NULL,
  oleh_id   INT REFERENCES pengguna(id),
  nota      TEXT,
  masa      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS bayaran (
  id          SERIAL PRIMARY KEY,
  kes_id      INT NOT NULL REFERENCES kes(id),
  jumlah      NUMERIC(12,2) NOT NULL CHECK (jumlah > 0),
  kaedah      TEXT NOT NULL,
  rujukan     TEXT NOT NULL,
  oleh_id     INT NOT NULL REFERENCES pengguna(id),
  tarikh_bayar DATE NOT NULL DEFAULT CURRENT_DATE
);

CREATE TABLE IF NOT EXISTS notifikasi (
  id        SERIAL PRIMARY KEY,
  kes_id    INT REFERENCES kes(id) ON DELETE CASCADE,
  saluran   TEXT NOT NULL,
  templat   TEXT NOT NULL,
  mesej     TEXT NOT NULL,
  status_hantar TEXT NOT NULL DEFAULT 'DALAM_BARISAN',
  masa      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS log_audit (
  id         BIGSERIAL PRIMARY KEY,
  pengguna_id INT,
  tindakan   TEXT NOT NULL,
  objek      TEXT NOT NULL,
  objek_id   TEXT,
  butiran    JSONB,
  masa       TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Log audit hanya boleh ditambah, tidak boleh diubah atau dipadam.
CREATE OR REPLACE FUNCTION log_audit_tolak_ubah() RETURNS trigger AS $$
BEGIN RAISE EXCEPTION 'log_audit hanya boleh ditambah'; END; $$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS log_audit_kekal ON log_audit;
CREATE TRIGGER log_audit_kekal BEFORE UPDATE OR DELETE ON log_audit
  FOR EACH ROW EXECUTE FUNCTION log_audit_tolak_ubah();

-- Isyarat masa sebenar: papan pemuka mendengar saluran kes_berubah.
CREATE OR REPLACE FUNCTION kes_berubah_notify() RETURNS trigger AS $$
BEGIN PERFORM pg_notify('kes_berubah', NEW.id::text); RETURN NEW; END; $$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS kes_notify ON kes;
CREATE TRIGGER kes_notify AFTER INSERT OR UPDATE ON kes
  FOR EACH ROW EXECUTE FUNCTION kes_berubah_notify();
