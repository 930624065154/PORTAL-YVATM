import type { PoolClient } from "pg";
import { pool } from "./db";

export async function audit(
  penggunaId: number | null,
  tindakan: string,
  objek: string,
  objekId: string | number | null,
  butiran?: unknown,
  c?: PoolClient,
) {
  const db = c ?? pool();
  await db.query(
    "INSERT INTO log_audit (pengguna_id, tindakan, objek, objek_id, butiran) VALUES ($1,$2,$3,$4,$5)",
    [penggunaId, tindakan, objek, objekId === null ? null : String(objekId), butiran ? JSON.stringify(butiran) : null],
  );
}
