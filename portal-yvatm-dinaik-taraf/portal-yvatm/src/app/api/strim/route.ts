import { sesiSemasa } from "@/lib/auth";
import { ambilStatistik } from "@/lib/statistik";
import { strim } from "@/lib/strim";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(req: Request) {
  const s = await sesiSemasa();
  if (!s || s.peranan === "PEMOHON") return new Response("Tidak dibenarkan", { status: 403 });
  const enc = new TextEncoder();
  const em = strim();
  let tutup = () => {};
  const badan = new ReadableStream({
    async start(ctrl) {
      const hantar = async () => {
        try { ctrl.enqueue(enc.encode(`data: ${JSON.stringify(await ambilStatistik())}\n\n`)); } catch { tutup(); }
      };
      const hb = setInterval(() => { try { ctrl.enqueue(enc.encode(": hb\n\n")); } catch { tutup(); } }, 25_000);
      em.on("berubah", hantar);
      tutup = () => { clearInterval(hb); em.off("berubah", hantar); try { ctrl.close(); } catch {} };
      req.signal.addEventListener("abort", tutup);
      await hantar();
    },
    cancel() { tutup(); },
  });
  return new Response(badan, { headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache, no-transform", Connection: "keep-alive" } });
}
