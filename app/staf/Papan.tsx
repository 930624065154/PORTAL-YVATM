"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { Statistik } from "@/lib/statistik";

const KAD: [string, string][] = [
  ["DIHANTAR", "Baharu"], ["DALAM_SEMAKAN", "Dalam semakan"], ["DIPULANGKAN", "Dipulangkan"],
  ["MENUNGGU_KELULUSAN", "Menunggu kelulusan"], ["DILULUSKAN", "Menunggu bayaran"], ["DIBAYAR", "Dibayar"], ["DITOLAK", "Ditolak"],
];

export default function Papan({ awal, hari }: { awal: Statistik; hari: number }) {
  const [s, setS] = useState(awal);
  const [langsung, setLangsung] = useState(false);
  useEffect(() => {
    const es = new EventSource("/api/strim");
    es.onopen = () => setLangsung(true);
    es.onmessage = (e) => setS(JSON.parse(e.data));
    es.onerror = () => setLangsung(false);
    return () => es.close();
  }, []);
  return (
    <section aria-label="Ringkasan kes">
      <p className="kecil" aria-live="polite">{langsung ? "Dikemas kini secara langsung" : "Menyambung semula..."}</p>
      <div className="kpi">
        {KAD.map(([k, nama]) => (
          <Link key={k} href={`/staf?status=${k}`}><div className="n">{s.mengikutStatus[k] ?? 0}</div>{nama}</Link>
        ))}
        <div className={s.tertunggak ? "menonjol" : ""}><div className="n">{s.tertunggak}</div>Tertunggak (lebih {hari} hari)</div>
        <div><div className="n">RM{s.jumlahBayaranBulanIni.toLocaleString("ms-MY")}</div>Dibayar bulan ini ({s.bayaranBulanIni} kes)</div>
      </div>
    </section>
  );
}
