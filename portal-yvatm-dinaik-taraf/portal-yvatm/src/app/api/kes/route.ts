import { NextResponse } from "next/server";
import { sesiSemasa } from "@/lib/auth";
import { ciptaKes, RalatBisnes } from "@/lib/kes";

export async function POST(req: Request) {
  const s = await sesiSemasa();
  if (!s || s.peranan !== "PEMOHON") return NextResponse.json({ ralat: "Tidak dibenarkan" }, { status: 403 });
  const body = await req.json().catch(() => null);
  if (!body || typeof body.jawapan !== "object") return NextResponse.json({ ralat: "Permintaan tidak sah" }, { status: 400 });
  try {
    const id = await ciptaKes(s.uid, String(body.kod ?? ""), body.jawapan);
    return NextResponse.json({ id });
  } catch (e) {
    if (e instanceof RalatBisnes) return NextResponse.json({ ralat: e.message }, { status: 422 });
    throw e;
  }
}
