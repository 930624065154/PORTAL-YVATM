import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { Peranan } from "./workflow";

export type Sesi = { uid: number; peranan: Peranan; nama: string };
const NAMA = "sesi_yvatm";

function kunci() {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) throw new Error("SESSION_SECRET mesti sekurang-kurangnya 32 aksara");
  return new TextEncoder().encode(s);
}

export async function cipta(sesi: Sesi) {
  const token = await new SignJWT({ ...sesi })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("8h")
    .sign(kunci());
  (await cookies()).set(NAMA, token, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 8 * 3600 });
}

export async function sesiSemasa(): Promise<Sesi | null> {
  const t = (await cookies()).get(NAMA)?.value;
  if (!t) return null;
  try {
    const { payload } = await jwtVerify(t, kunci());
    return { uid: Number(payload.uid), peranan: payload.peranan as Peranan, nama: String(payload.nama) };
  } catch {
    return null;
  }
}

export async function tamat() {
  (await cookies()).delete(NAMA);
}

export async function perluSesi(...dibenarkan: Peranan[]): Promise<Sesi> {
  const s = await sesiSemasa();
  if (!s) redirect("/masuk");
  if (dibenarkan.length && !dibenarkan.includes(s.peranan)) redirect(s.peranan === "PEMOHON" ? "/permohonan" : "/staf");
  return s;
}

export const ADALAH_STAF = (p: Peranan) => p !== "PEMOHON";
