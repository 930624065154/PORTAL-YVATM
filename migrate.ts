import "./env";
import { readFileSync } from "fs";
import { pool } from "../src/lib/db";

async function main() {
  await pool().query(readFileSync("db/schema.sql", "utf8"));
  console.log("Skema sedia.");
  await pool().end();
}
main().catch((e) => { console.error(e); process.exit(1); });
