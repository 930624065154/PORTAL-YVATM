import { redirect } from "next/navigation";
import { sesiSemasa } from "@/lib/auth";

export default async function Laman() {
  const s = await sesiSemasa();
  if (!s) redirect("/masuk");
  redirect(s.peranan === "PEMOHON" ? "/permohonan" : "/staf");
}
