"use client";
import Link from "next/link";
import { useFormState, useFormStatus } from "react-dom";
import { logMasuk } from "../actions";

function Butang() {
  const { pending } = useFormStatus();
  return <button className="btn penuh" disabled={pending} style={{ marginTop: "1.2rem" }}>{pending ? "Sila tunggu..." : "Log masuk"}</button>;
}

export default function Masuk() {
  const [state, aksi] = useFormState(logMasuk, undefined);
  return (
    <main>
      <h1>Log masuk</h1>
      <form action={aksi} className="kad">
        <label htmlFor="pengecam">No. kad pengenalan (pemohon) atau emel (pegawai)</label>
        <input id="pengecam" name="pengecam" type="text" autoComplete="username" required />
        <label htmlFor="kata">Kata laluan</label>
        <input id="kata" name="kata" type="password" autoComplete="current-password" required />
        {state?.ralat && <p className="ralat" role="alert">{state.ralat}</p>}
        <Butang />
      </form>
      <p>Belum ada akaun? <Link href="/daftar"><strong>Daftar sebagai pemohon</strong></Link></p>
    </main>
  );
}
