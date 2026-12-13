import { notFound } from "next/navigation";
import { perluSesi } from "@/lib/auth";
import { definisiAktif, RalatBisnes } from "@/lib/kes";
import Wizard from "./Wizard";

export const dynamic = "force-dynamic";

export default async function Borang({ params }: { params: { kod: string } }) {
  await perluSesi("PEMOHON");
  const bv = await definisiAktif(params.kod).catch((e) => { if (e instanceof RalatBisnes) return null; throw e; });
  if (!bv) notFound();
  return (
    <main>
      <h1 style={{ fontSize: "1.2rem", color: "var(--muted)" }}>{bv.definisi.nama}</h1>
      <Wizard def={bv.definisi} kod={params.kod} />
    </main>
  );
}
