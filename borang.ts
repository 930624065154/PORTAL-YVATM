import "./env";
import { pool } from "../src/lib/db";
import { terbitBorang } from "./terbitBorang";

terbitBorang(pool()).then(() => { console.log("Borang sedia."); return pool().end(); }).catch((e) => { console.error(e); process.exit(1); });
