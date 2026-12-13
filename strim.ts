import { Client } from "pg";
import { EventEmitter } from "events";

// Satu sambungan LISTEN dikongsi semua pelanggan SSE dalam proses ini.
const g = globalThis as unknown as { __strim?: EventEmitter; __strimMula?: boolean };

export function strim(): EventEmitter {
  if (!g.__strim) g.__strim = new EventEmitter().setMaxListeners(0);
  if (!g.__strimMula) {
    g.__strimMula = true;
    mula(g.__strim);
  }
  return g.__strim;
}

function mula(em: EventEmitter) {
  let timer: NodeJS.Timeout | undefined;
  const sambung = async () => {
    const c = new Client({ connectionString: process.env.DATABASE_URL });
    c.on("error", () => setTimeout(sambung, 3000));
    c.on("end", () => setTimeout(sambung, 3000));
    c.on("notification", () => {
      clearTimeout(timer);
      timer = setTimeout(() => em.emit("berubah"), 250); // gabungkan letusan perubahan
    });
    try {
      await c.connect();
      await c.query("LISTEN kes_berubah");
    } catch {
      setTimeout(sambung, 3000);
    }
  };
  void sambung();
}
