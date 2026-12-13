import Link from "next/link";
import { notFound } from "next/navigation";
import { perluSesi } from "@/lib/auth";
import { ambilDokumen, ambilKes, ambilSejarah, fmtTarikh, lencanaStatus } from "@/lib/papar";
import { dokumenWajib, medanTerlihat } from "@/lib/rules";
import { STATUS_LABEL, tindakanTersedia } from "@/lib/workflow";
import { sahkanDok, tindakan } from "../../../actions";

export const dynamic = "force-dynamic";

const LABEL_TINDAKAN: Record<string, string> = {
  DALAM_SEMAKAN: "Ambil kes untuk disemak", DIPULANGKAN: "Pulangkan kepada pemohon", MENUNGGU_KELULUSAN: "Hantar untuk kelulusan",
  DILULUSKAN: "Luluskan", DITOLAK: "Tolak", DIBAYAR: "Rekod bayaran", DITUTUP: "Tutup kes",
};

export default async function KesStaf({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ralat?: string; ok?: string }> }) {
  const s = await perluSesi("SEMAKAN", "KELULUSAN", "KEWANGAN", "ADMIN", "JURUAUDIT");
  const { id } = await params;
  const sp = await searchParams;
  const kes = await ambilKes(Number(id));
  if (!kes) notFound();
  const [dok, sejarah] = await Promise.all([ambilDokumen(kes.id), ambilSejarah(kes.id)]);
  const balik = `/staf/kes/${kes.id}`;
  const boleh = tindakanTersedia(kes.status, s.peranan);
  const sayaSemak = s.peranan === "SEMAKAN" && kes.status === "DALAM_SEMAKAN" && kes.pegawai_semakan_id === s.uid;
  const wajib = dokumenWajib(kes.definisi, kes.jawapan);

  return (
    <main className="lebar">
      <p><Link href="/staf">&larr; Kembali ke senarai</Link></p>
      <h1>{kes.no_rujukan} <span className={`lencana ${lencanaStatus(kes.status)}`}>{STATUS_LABEL[kes.status]}</span></h1>
      {sp.ralat && <p className="amaran ralat" role="alert">{sp.ralat}</p>}
      {sp.ok && <p className="berjaya">{sp.ok}</p>}

      <div className="kad">
        <h2 style={{ marginTop: 0 }}>Maklumat permohonan</h2>
        <dl className="butir">
          {medanTerlihat(kes.definisi, kes.jawapan).filter((m) => m.jenis !== "perakuan").map((m) => (
            <div key={m.id} style={{ display: "contents" }}>
              <dt>{m.label}</dt>
              <dd>{m.jenis === "pilihan" ? m.pilihan?.find((p) => p.nilai === kes.jawapan[m.id])?.label : String(kes.jawapan[m.id] ?? "-")}</dd>
            </div>
          ))}
        </dl>
      </div>

      <div className="kad">
        <h2 style={{ marginTop: 0 }}>Dokumen</h2>
        {wajib.map((j) => {
          const ada = dok.filter((d) => d.jenis_dokumen === j);
          return (
            <div key={j} className="dok">
              <div style={{ flex: "1 1 280px" }}>
                <strong>{kes.definisi.dokumen[j]}</strong>
                {ada.length === 0 && <div><span className="lencana warn">Tiada</span></div>}
                {ada.map((d) => (
                  <div key={d.id} style={{ display: "flex", gap: ".6rem", alignItems: "center", flexWrap: "wrap", marginTop: ".3rem" }}>
                    <a href={`/api/dokumen/${d.id}`} target="_blank" rel="noopener">{d.nama_asal}</a>
                    <span className={`lencana ${d.disahkan === true ? "ok" : d.disahkan === false ? "bad" : ""}`}>{d.disahkan === true ? "Disahkan" : d.disahkan === false ? "Ditolak" : "Belum disemak"}</span>
                    {sayaSemak && (
                      <form action={sahkanDok} style={{ display: "flex", gap: ".4rem" }}>
                        <input type="hidden" name="dokId" value={d.id} /><input type="hidden" name="balik" value={balik} />
                        <button className="btn sekunder" style={{ minHeight: 40 }} name="sah" value="1">Sahkan</button>
                        <button className="btn sekunder" style={{ minHeight: 40 }} name="sah" value="0">Tolak</button>
                      </form>
                    )}
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      {boleh.length > 0 && (
        <div className="kad">
          <h2 style={{ marginTop: 0 }}>Tindakan</h2>
          {boleh.map((p) => (
            <form key={p.ke} action={tindakan} style={{ marginBottom: "1rem", paddingBottom: "1rem", borderBottom: "1px solid var(--line)" }}>
              <input type="hidden" name="kesId" value={kes.id} /><input type="hidden" name="ke" value={p.ke} /><input type="hidden" name="balik" value={balik} />
              {p.perluNota && (<><label htmlFor={`n-${p.ke}`}>Sebab (wajib)</label><textarea id={`n-${p.ke}`} name="nota" rows={3} required /></>)}
              {p.ke === "DIBAYAR" && (<>
                <label htmlFor="jumlah">Jumlah (RM)</label>
                <input id="jumlah" name="jumlah" type="number" step="0.01" min="0.01" defaultValue={kes.definisi.jumlahBantuan ?? ""} required />
                <label htmlFor="kaedah">Kaedah</label>
                <input id="kaedah" name="kaedah" type="text" defaultValue={kes.definisi.medan.find((m) => m.id === "cara_bayaran")?.pilihan?.find((x) => x.nilai === kes.jawapan.cara_bayaran)?.label ?? "Pindahan bank"} required />
                <label htmlFor="rujukan">No. rujukan pembayaran</label>
                <input id="rujukan" name="rujukan" type="text" required />
              </>)}
              <div className="baris"><button className={`btn ${p.ke === "DITOLAK" || p.ke === "DIPULANGKAN" ? "bahaya" : ""}`}>{LABEL_TINDAKAN[p.ke]}</button></div>
            </form>
          ))}
        </div>
      )}

      <h2>Sejarah</h2>
      <ol className="garis">
        {sejarah.map((x, i) => (
          <li key={i} className={i === sejarah.length - 1 ? "semasa" : ""}>
            <strong>{STATUS_LABEL[x.ke]}</strong> <span className="kecil">oleh {x.oleh ?? "-"}, {fmtTarikh(x.masa)}</span>
            {x.nota && <div>{x.nota}</div>}
          </li>
        ))}
      </ol>
    </main>
  );
}
