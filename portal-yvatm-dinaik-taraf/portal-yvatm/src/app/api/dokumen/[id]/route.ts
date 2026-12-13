import { NextResponse } from "next/server";
import { sesiSemasa } from "@/lib/auth";
import { query } from "@/lib/db";
import { audit } from "@/lib/audit";
import { bacaFail } from "@/lib/storage";

export const runtime = "nodejs";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const s = await sesiSemasa();
  if (!s) return new Response("Tidak dibenarkan", { status: 401 });
  const [d] = await query<{ kunci_storan: string; mime: string; nama_asal: string; pemohon_id: number; id: number }>(
    "SELECT d.id, d.kunci_storan, d.mime, d.nama_asal, k.pemohon_id FROM dokumen_muatnaik d JOIN kes k ON k.id=d.kes_id WHERE d.id=$1", [Number((await params).id)]);
  if (!d || (s.peranan === "PEMOHON" && d.pemohon_id !== s.uid)) return new Response("Tidak ditemui", { status: 404 });
  const buf = await bacaFail(d.kunci_storan);
  await audit(s.uid, "LIHAT_DOKUMEN", "dokumen", d.id);
  return new Response(new Uint8Array(buf), {
    headers: {
      "Content-Type": d.mime,
      "Content-Disposition": `inline; filename="${encodeURIComponent(d.nama_asal)}"`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
      "Content-Security-Policy": "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox",
    },
  });
}
