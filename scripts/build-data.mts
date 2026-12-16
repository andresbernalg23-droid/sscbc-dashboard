// Genera la respuesta completa del tablero a partir de los CSV descargados.
// Uso: npx tsx scripts/build-data.mts <carpeta-csv> <salida.json>
import fs from "fs";
import path from "path";
import { parseCSV } from "./lib/csv-parser.ts";
import { buildDashboardResponse } from "./lib/dashboard-engine.ts";
import * as redes from "./lib/redes-engine.ts";

const [liveDir, out] = process.argv.slice(2);
const realData = parseCSV(fs.readFileSync(path.join(liveDir, "main.csv"), "utf8"));
console.log("Base General:", realData.length, "registros");
const recs: any[] = [];
for (const t of ["Ciudadanas", "MUCPAZ", "Juveniles"]) {
  const f = path.join(liveDir, t + ".csv");
  if (!fs.existsSync(f)) continue;
  const r = redes.parseSingleRedesCSV(fs.readFileSync(f, "utf8"), t);
  console.log("Redes", t + ":", r.length);
  recs.push(...r);
}
for (const r of recs) r.nombreCompleto = ""; // datos personales: no se publican
const redesObj = recs.length ? { rawRecords: recs, ...redes.computeRedesSummaries(recs), lastUpdated: new Date().toISOString() } : undefined;
const resp = buildDashboardResponse(realData, "https://docs.google.com/spreadsheets/d/1T91KPWnYLclehTGHyK0t9piueUlFkt_6MkmxjJgzCs4/edit?gid=0#gid=0", redesObj as any);
fs.writeFileSync(out, JSON.stringify(resp));
