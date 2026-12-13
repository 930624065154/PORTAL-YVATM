import { NextResponse } from "next/server";
import { sesiSemasa } from "@/lib/auth";
import { query, pool } from "@/lib/db";
import { audit } from "@/lib/audit";
import { ambilKes } from "@/lib/papar";
import { dokumenWajib } from "@/lib/rules";
import { JENIS_DIBENARKAN, SAIZ_MAKS, jenisSebenar, simpanFail } from "@/lib/storage";

export const runtime = "nodejs";
const HAD_FAIL_SEJENIS = 10;

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const s = await sesiSemasa();
  if (!s || s.peranan !== "PEMOHON") return NextResponse.json({ ralat: "Tidak dibenarkan" }, { status: 403 });
  const kes = await ambilKes(Number((await params).id));
  if (!kes || kes.pemohon_id !== s.uid) return NextResponse.json({ ralat: "Kes tidak ditemui" }, { status: 404 });
  if (!["DRAF", "DIPULANGKAN"].includes(kes.status)) return NextResponse.json({ ralat: "Dokumen tidak boleh ditambah pada status ini." }, { status: 409 });

  const fd = await req.formData().catch(() => null);
  const jenis = String(fd?.get("jenis") ?? "");
  const fail = fd?.get("fail");
  if (!fd || !(fail instanceof File)) return NextResponse.json({ ralat: "Tiada fail diterima." }, { status: 400 });
  if (!dokumenWajib(kes.definisi, kes.jawapan).includes(jenis)) return NextResponse.json({ ralat: "Jenis dokumen tidak diperlukan untuk kes ini." }, { status: 422 });
  if (fail.size === 0 || fail.size > SAIZ_MAKS) return NextResponse.json({ ralat: "Saiz fail mesti kurang daripada 5 MB." }, { status: 422 });

  const buf = Buffer.from(await fail.arrayBuffer());
  const mime = jenisSebenar(buf);
  if (!mime || !JENIS_DIBENARKAN[mime]) return NextResponse.json({ ralat: "Hanya fail PDF, JPG atau PNG dibenarkan." }, { status: 422 });
  const [{ n }] = await query<{ n: string }>("SELECT count(*) n FROM dokumen_muatnaik WHERE kes_id=$1 AND jenis_dokumen=$2", [kes.id, jenis]);
  if (Number(n) >= HAD_FAIL_SEJENIS) return NextResponse.json({ ralat: "Terlalu banyak fail untuk dokumen ini." }, { status: 422 });

  const { kunci, hash } = await simpanFail(buf, mime);
  const nama = fail.name.replace(/[^\w.\- ]/g, "_").slice(0, 120) || "dokumen";
  const r = await pool().query(
    `INSERT INTO dokumen_muatnaik (kes_id, jenis_dokumen, nama_asal, mime, saiz, kunci_storan, hash_sha256) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id`,
    [kes.id, jenis, nama, mime, buf.length, kunci, hash]);
  await audit(s.uid, "MUAT_NAIK_DOKUMEN", "dokumen", r.rows[0].id, { kes: kes.id, jenis });
  return NextResponse.json({ id: r.rows[0].id });
}
