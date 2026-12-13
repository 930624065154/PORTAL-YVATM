"use client";
import Link from "next/link";
import { useFormState, useFormStatus } from "react-dom";
import { daftar } from "../actions";

function Butang() {
  const { pending } = useFormStatus();
  return <button className="btn penuh" disabled={pending} style={{ marginTop: "1.2rem" }}>{pending ? "Sila tunggu..." : "Daftar"}</button>;
}

export default function Daftar() {
  const [state, aksi] = useFormState(daftar, undefined);
  return (
    <main>
      <h1>Daftar akaun pemohon</h1>
      <form action={aksi} className="kad">
        <label htmlFor="nama">Nama penuh seperti dalam kad pengenalan</label>
        <input id="nama" name="nama" type="text" autoComplete="name" required />
        <label htmlFor="mykad">No. kad pengenalan (12 angka, tanpa sengkang)</label>
        <input id="mykad" name="mykad" type="text" inputMode="numeric" pattern="\d{12}" maxLength={12} required />
        <label htmlFor="telefon">No. telefon bimbit</label>
        <input id="telefon" name="telefon" type="tel" autoComplete="tel" required />
        <label htmlFor="kata">Kata laluan (sekurang-kurangnya 8 aksara)</label>
        <input id="kata" name="kata" type="password" autoComplete="new-password" minLength={8} required />
        {state?.ralat && <p className="ralat" role="alert">{state.ralat}</p>}
        <p className="kecil">Maklumat anda digunakan untuk memproses permohonan sahaja dan dilindungi mengikut Akta Perlindungan Data Peribadi 2010.</p>
        <Butang />
      </form>
      <p>Sudah ada akaun? <Link href="/masuk"><strong>Log masuk</strong></Link></p>
    </main>
  );
}
