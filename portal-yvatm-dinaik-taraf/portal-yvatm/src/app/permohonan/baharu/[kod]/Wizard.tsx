"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { medanTerlihat, sahkanMedan, semakKelayakan, type Definisi, type Jawapan, type Medan } from "@/lib/rules";

export default function Wizard({ def, kod }: { def: Definisi; kod: string }) {
  const router = useRouter();
  const [jawapan, setJawapan] = useState<Jawapan>({});
  const [idx, setIdx] = useState(0);
  const [ralat, setRalat] = useState<string | null>(null);
  const [halangan, setHalangan] = useState<string[]>([]);
  const [hantar, setHantar] = useState(false);

  const terlihat = medanTerlihat(def, jawapan);
  const semak = idx >= terlihat.length; // skrin semakan akhir
  const m: Medan | undefined = terlihat[idx];

  function tetap(id: string, nilai: string) {
    setJawapan((j) => ({ ...j, [id]: nilai }));
    setRalat(null);
  }

  function seterusnya() {
    if (!m) return;
    const r = sahkanMedan(m, jawapan[m.id]);
    if (r) return setRalat(r);
    const h = semakKelayakan(def, jawapan);
    if (h.length) return setHalangan(h);
    setIdx(idx + 1);
  }

  async function hantarKes() {
    setHantar(true); setRalat(null);
    const res = await fetch("/api/kes", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kod, jawapan }) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) { setRalat(data.ralat ?? "Gagal menghantar. Cuba lagi."); setHantar(false); return; }
    router.push(`/permohonan/${data.id}`);
  }

  if (halangan.length) {
    return (
      <div className="kad" role="alert">
        <h2 style={{ marginTop: 0 }}>Maaf, permohonan ini belum layak</h2>
        {halangan.map((h) => <p key={h}>{h}</p>)}
        <p className="kecil">Jika jawapan anda salah, sila kembali dan betulkan. Untuk bantuan, hubungi Yayasan Veteran ATM.</p>
        <button className="btn sekunder" onClick={() => setHalangan([])}>Kembali dan betulkan jawapan</button>
      </div>
    );
  }

  if (semak) {
    return (
      <div>
        <h1>Semak maklumat anda</h1>
        <div className="kad">
          <dl className="butir">
            {terlihat.filter((x) => x.jenis !== "perakuan").map((x) => (
              <div key={x.id} style={{ display: "contents" }}>
                <dt>{x.label}</dt>
                <dd>{x.jenis === "pilihan" ? x.pilihan?.find((p) => p.nilai === jawapan[x.id])?.label : String(jawapan[x.id] ?? "-")}</dd>
              </div>
            ))}
          </dl>
        </div>
        <p className="kecil">Selepas ini anda akan diminta memuat naik dokumen. Salinan dokumen hendaklah disahkan.</p>
        {ralat && <p className="ralat" role="alert">{ralat}</p>}
        <div className="baris">
          <button className="btn sekunder" onClick={() => setIdx(terlihat.length - 1)} disabled={hantar}>Kembali</button>
          <button className="btn" onClick={hantarKes} disabled={hantar}>{hantar ? "Sila tunggu..." : "Simpan dan muat naik dokumen"}</button>
        </div>
      </div>
    );
  }

  const nilai = String(jawapan[m!.id] ?? "");
  const jenisInput: Record<string, string> = { teks: "text", mykad: "text", tarikh: "date", nombor: "number", telefon: "tel", emel: "email" };
  return (
    <div>
      <p className="kecil" aria-live="polite">Soalan {idx + 1} daripada {terlihat.length}</p>
      <div className="bar" aria-hidden="true"><span style={{ width: `${((idx + 1) / terlihat.length) * 100}%` }} /></div>
      <form onSubmit={(e) => { e.preventDefault(); seterusnya(); }}>
        <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
          <legend style={{ fontSize: "1.4rem", fontWeight: 700, marginBottom: ".8rem" }}>{m!.label}</legend>
          {m!.jenis === "pilihan" && m!.pilihan!.map((p) => (
            <button type="button" key={p.nilai} className="pilihan" aria-pressed={nilai === p.nilai} onClick={() => tetap(m!.id, p.nilai)}>{p.label}</button>
          ))}
          {m!.jenis === "perakuan" && (
            <label style={{ display: "flex", gap: ".8rem", alignItems: "flex-start", fontWeight: 600 }}>
              <input type="checkbox" checked={nilai === "ya"} onChange={(e) => tetap(m!.id, e.target.checked ? "ya" : "")} style={{ width: 32, height: 32, marginTop: 4 }} />
              <span>Saya memperakui semua butir di atas serta dokumen yang dilampirkan adalah betul.</span>
            </label>
          )}
          {m!.jenis !== "pilihan" && m!.jenis !== "perakuan" && (
            <input
              aria-label={m!.label}
              type={jenisInput[m!.jenis]}
              inputMode={m!.jenis === "mykad" || m!.jenis === "nombor" ? "numeric" : undefined}
              maxLength={m!.jenis === "mykad" ? 12 : undefined}
              min={m!.min} max={m!.jenis === "tarikh" ? new Date().toISOString().slice(0, 10) : m!.max}
              value={nilai}
              onChange={(e) => tetap(m!.id, e.target.value)}
              autoFocus
            />
          )}
          {m!.jenis === "mykad" && <p className="kecil">12 angka, tanpa sengkang.</p>}
          {m!.wajib === false && <p className="kecil">Ruangan ini boleh dikosongkan.</p>}
        </fieldset>
        {ralat && <p className="ralat" role="alert">{ralat}</p>}
        <div className="baris">
          {idx > 0 && <button type="button" className="btn sekunder" onClick={() => { setRalat(null); setIdx(idx - 1); }}>Kembali</button>}
          <button type="submit" className="btn">Seterusnya</button>
        </div>
      </form>
    </div>
  );
}
