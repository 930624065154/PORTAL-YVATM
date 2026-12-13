import "./globals.css";
import Link from "next/link";
import type { Metadata } from "next";
import { sesiSemasa } from "@/lib/auth";
import { logKeluar } from "./actions";

export const metadata: Metadata = { title: "Portal Yayasan Veteran ATM", description: "Permohonan bantuan Yayasan Veteran ATM" };

export default async function Layout({ children }: { children: React.ReactNode }) {
  const s = await sesiSemasa();
  return (
    <html lang="ms">
      <body>
        <header className="atas">
          <span className="tajuk">Yayasan Veteran ATM</span>
          {s?.peranan === "PEMOHON" && (<>
            <Link href="/permohonan">Permohonan saya</Link>
            <Link href="/permohonan/baharu">Mohon baharu</Link>
          </>)}
          {s && s.peranan !== "PEMOHON" && <Link href="/staf">Papan pemuka</Link>}
          {s && <form action={logKeluar}><button className="btn sekunder" style={{ minHeight: 44 }}>Keluar</button></form>}
        </header>
        {children}
      </body>
    </html>
  );
}
