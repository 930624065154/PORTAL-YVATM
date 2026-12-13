"use client";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

export default function MuatNaik({ kesId, jenis, label }: { kesId: number; jenis: string; label: string }) {
  const router = useRouter();
  const ref = useRef<HTMLInputElement>(null);
  const [ralat, setRalat] = useState<string | null>(null);
  const [sibuk, setSibuk] = useState(false);

  async function hantar(files: FileList | null) {
    if (!files?.length) return;
    setSibuk(true); setRalat(null);
    for (const f of Array.from(files)) {
      const fd = new FormData();
      fd.set("jenis", jenis); fd.set("fail", f);
      const res = await fetch(`/api/kes/${kesId}/dokumen`, { method: "POST", body: fd });
      if (!res.ok) { setRalat((await res.json().catch(() => ({}))).ralat ?? "Muat naik gagal."); break; }
    }
    setSibuk(false);
    if (ref.current) ref.current.value = "";
    router.refresh();
  }

  return (
    <div>
      <input ref={ref} type="file" accept="application/pdf,image/jpeg,image/png" multiple hidden id={`f-${jenis}`} onChange={(e) => hantar(e.target.files)} aria-label={`Muat naik ${label}`} />
      <label htmlFor={`f-${jenis}`} className="btn sekunder" style={{ margin: 0, cursor: "pointer" }} aria-disabled={sibuk}>
        {sibuk ? "Sedang dimuat naik..." : "Pilih fail atau ambil gambar"}
      </label>
      {ralat && <p className="ralat" role="alert">{ralat}</p>}
    </div>
  );
}
