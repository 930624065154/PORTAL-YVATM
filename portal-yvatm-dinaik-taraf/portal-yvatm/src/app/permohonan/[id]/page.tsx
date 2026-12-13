import { notFound } from "next/navigation";
import { perluSesi } from "@/lib/auth";
import { ambilDokumen, ambilKes, ambilSejarah, fmtTarikh, lencanaStatus } from "@/lib/papar";
import { dokumenKurang, dokumenWajib } from "@/lib/rules";
import { STATUS_LABEL } from "@/lib/workflow";
import { tindakan } from "../../actions";
import MuatNaik from "./MuatNaik";

export const dynamic = "force-dynamic";

export default async function Butiran({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ralat?: string; ok?: string }> }) {
  const s = await perluSesi("PEMOHON");
  const { id } = await params;
  const sp = await searchParams;
  const kes = await ambilKes(Number(id));
  if (!kes || kes.pemohon_id !== s.uid) notFound();
  const [dok, sejarah] = await Promise.all([ambilDokumen(kes.id), ambilSejarah(kes.id)]);
  const boleh = ["DRAF", "DIPULANGKAN"].includes(kes.status);
  const wajib = dokumenWajib(kes.definisi, kes.jawapan);
  const kurang = dokumenKurang(kes.definisi, kes.jawapan, dok.map((d) => d.jenis_dokumen));
  const pulang = kes.status === "DIPULANGKAN" ? [...sejarah].reverse().find((x) => x.ke === "DIPULANGKAN") : null;
  const ditolak = kes.status === "DITOLAK" ? [...sejarah].reverse().find((x) => x.ke === "DITOLAK") : null;

  return (
    <main>
      <p className="kecil">No. rujukan</p>
      <h1 style={{ marginTop: 0 }}>{kes.no_rujukan} <span className={`lencana ${lencanaStatus(kes.status)}`}>{STATUS_LABEL[kes.status]}</span></h1>
      {sp.ralat && <p className="ralat amaran" role="alert">{sp.ralat}</p>}
      {sp.ok && <p className="berjaya">{sp.ok}</p>}
      {pulang && <div className="amaran"><strong>Permohonan dipulangkan.</strong> Sebab: {pulang.nota}<br />Sila betulkan atau tambah dokumen, kemudian hantar semula.</div>}
      {ditolak && <div className="amaran"><strong>Permohonan tidak berjaya.</strong> Sebab: {ditolak.nota}</div>}

      <h2>Status</h2>
      <ol className="garis">
        {sejarah.map((x, i) => (
          <li key={i} className={i === sejarah.length - 1 ? "semasa" : ""}>
            <strong>{STATUS_LABEL[x.ke]}</strong><br /><span className="kecil">{fmtTarikh(x.masa)}</span>
          </li>
        ))}
      </ol>

      <h2>Dokumen</h2>
      <div className="kad">
        {boleh && <p className="kecil">Salinan dokumen hendaklah disahkan. Fail PDF, JPG atau PNG, tidak melebihi 5 MB. Anda boleh memuat naik beberapa muka surat bagi satu dokumen.</p>}
        {wajib.map((j) => {
          const ada = dok.filter((d) => d.jenis_dokumen === j);
          return (
            <div key={j} className="dok">
              <div style={{ flex: "1 1 260px" }}>
                <strong>{kes.definisi.dokumen[j]}</strong><br />
                {ada.length ? <span className="lencana ok">{ada.length} fail dimuat naik</span> : <span className="lencana warn">Belum dimuat naik</span>}
                {ada.map((d) => <div key={d.id} className="kecil"><a href={`/api/dokumen/${d.id}`} target="_blank" rel="noopener">{d.nama_asal}</a>{d.disahkan === false && " (ditolak pegawai)"}</div>)}
              </div>
              {boleh && <MuatNaik kesId={kes.id} jenis={j} label={kes.definisi.dokumen[j]} />}
            </div>
          );
        })}
      </div>

      {boleh && (
        <form action={tindakan}>
          <input type="hidden" name="kesId" value={kes.id} />
          <input type="hidden" name="ke" value="DIHANTAR" />
          <input type="hidden" name="balik" value={`/permohonan/${kes.id}`} />
          <button className="btn penuh" disabled={kurang.length > 0}>
            {kurang.length ? `Lengkapkan ${kurang.length} dokumen untuk menghantar` : "Hantar permohonan"}
          </button>
        </form>
      )}
    </main>
  );
}
