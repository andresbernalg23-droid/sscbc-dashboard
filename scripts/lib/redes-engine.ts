import { RedesRecord, RedesTablaAnoRow, RedesTablaZonaRow, RedesTablaPromotorRow, RedesDataObj } from '../types';

export const REDES_SPREADSHEET_ID = "101cfJWH-1L7_dFtNkfFKRztmkQ5PXalS";

export const REDES_GIDS = [
  { type: "Ciudadanas" as const, gid: "1633025113" },
  { type: "MUCPAZ" as const, gid: "1878525786" },
  { type: "Juveniles" as const, gid: "91436178" }
];

export function parseCSVLine(line: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === ',' && !inQuotes) {
      result.push(current.trim().replace(/^"|"$/g, ""));
      current = "";
    } else {
      current += char;
    }
  }
  result.push(current.trim().replace(/^"|"$/g, ""));
  return result;
}

export function extractYear(fechaCreacion: string): string {
  const str = (fechaCreacion || "").toString().trim().toUpperCase();
  if (str.includes("2026") || str.includes("26")) return "2026";
  if (str.includes("2025") || str.includes("25")) return "2025";
  if (str.includes("2024") || str.includes("24")) return "2024";
  if (str.includes("2023") || str.includes("23")) return "2023";
  if (str.includes("2022") || str.includes("22")) return "2022";
  return "2022"; // default fallback
}

export function parseSingleRedesCSV(csvText: string, type: 'Ciudadanas' | 'MUCPAZ' | 'Juveniles'): RedesRecord[] {
  const lines = csvText.split("\n");
  let headerIdx = -1;

  for (let i = 0; i < lines.length; i++) {
    if (lines[i].includes("MUNICIPIO") && (lines[i].includes("PROMOTOR") || lines[i].includes("CREACIÓN") || lines[i].includes("RED"))) {
      headerIdx = i;
      break;
    }
  }

  if (headerIdx === -1) return [];

  const records: RedesRecord[] = [];

  for (let i = headerIdx + 1; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;

    const cols = parseCSVLine(line);
    if (cols.length < 5) continue;

    const noControl = cols[0] || "";
    const fechaCreacion = cols[1] || "";
    const municipio = (cols[2] || "").trim().toUpperCase();
    const nombreRed = (cols[3] || "").trim().toUpperCase();
    const col6Upper = (cols[6] || "").trim().toUpperCase();
    const col7Upper = (cols[7] || "").trim().toUpperCase();

    // Skip subheaders or empty rows
    if (
      municipio === "MUNICIPIO" ||
      nombreRed === "NOMBRE DE LA RED" ||
      nombreRed === "RED" ||
      col6Upper === "LIDER" ||
      col6Upper === "LÍDER" ||
      col7Upper.includes("APELLIDO") ||
      col7Upper.includes("INTEGRANTES")
    ) continue;
    if (!municipio && !nombreRed) continue;

    const inicioSeg = cols[4] || cols[5] || "INICIO";
    const rawLiderCol = (cols[6] || "").trim().toUpperCase();
    const isLider = rawLiderCol.includes("X") || rawLiderCol === "SI" || rawLiderCol === "SÍ" || rawLiderCol === "LIDER" || rawLiderCol === "1";
    
    // Member full name
    const apPaterno = cols[7] || cols[8] || "";
    const apMaterno = cols[8] || cols[9] || "";
    const nombres = cols[9] || cols[10] || "";
    const nombreCompleto = `${nombres} ${apPaterno} ${apMaterno}`.trim().replace(/\s+/g, ' ');

    // Sex
    const isM = (cols[10] || "").toUpperCase().includes("X") || (cols[11] || "").toUpperCase().includes("X");
    const isH = (cols[11] || "").toUpperCase().includes("X") || (cols[12] || "").toUpperCase().includes("X");
    const sexo = isM ? "M" : (isH ? "H" : "");

    // Ocupacion & Escolaridad
    const ocupacion = cols[15] || cols[16] || "";
    const escolaridad = cols[20] || cols[21] || "";

    const colonia = cols[cols.length - 4] || "";
    const zonaDelegacion = (cols[cols.length - 2] || "").trim().toUpperCase();
    const promotor = (cols[cols.length - 1] || "").trim().toUpperCase();

    records.push({
      type,
      noControl,
      fechaCreacion,
      year: extractYear(fechaCreacion),
      municipio,
      nombreRed,
      inicioSeguimiento: inicioSeg,
      isLider,
      nombreCompleto,
      sexo,
      ocupacion,
      escolaridad,
      colonia,
      zonaDelegacion: zonaDelegacion || "SIN ZONA",
      promotor: promotor || "SIN PROMOTOR"
    });
  }

  return records;
}

export function computeRedesSummaries(rawRecords: RedesRecord[]): {
  tablaAno: RedesTablaAnoRow[];
  tablaZona: RedesTablaZonaRow[];
  tablaPromotor: RedesTablaPromotorRow[];
} {
  // 1. Group by Year
  const yearMap: Record<string, {
    year: string;
    redesC: number; intC: number;
    redesM: number; intM: number;
    redesJ: number; intJ: number;
    lideres: number;
    totInt: number;
    mujeres: number;
    hombres: number;
  }> = {};

  rawRecords.forEach(r => {
    const y = r.year || "2022";
    if (!yearMap[y]) {
      yearMap[y] = {
        year: y,
        redesC: 0, intC: 0,
        redesM: 0, intM: 0,
        redesJ: 0, intJ: 0,
        lideres: 0,
        totInt: 0,
        mujeres: 0,
        hombres: 0
      };
    }
    const entry = yearMap[y];
    entry.totInt++;
    if (r.isLider) entry.lideres++;
    if (r.sexo === "M") entry.mujeres++;
    if (r.sexo === "H") entry.hombres++;

    if (r.type === "Ciudadanas") {
      entry.intC++;
      if (r.isLider) entry.redesC++;
    } else if (r.type === "MUCPAZ") {
      entry.intM++;
      if (r.isLider) entry.redesM++;
    } else if (r.type === "Juveniles") {
      entry.intJ++;
      if (r.isLider) entry.redesJ++;
    }
  });

  const tablaAno: RedesTablaAnoRow[] = Object.values(yearMap)
    .sort((a, b) => a.year.localeCompare(b.year))
    .map(e => ({
      year: e.year,
      redesCiudadanasCount: e.redesC,
      redesCiudadanasIntegrantes: e.intC,
      redesMucpazCount: e.redesM,
      redesMucpazIntegrantes: e.intM,
      redesJuvenilesCount: e.redesJ,
      redesJuvenilesIntegrantes: e.intJ,
      totalRedes: e.redesC + e.redesM + e.redesJ,
      totalIntegrantes: e.totInt,
      lideresCount: e.lideres,
      mujeresCount: e.mujeres,
      hombresCount: e.hombres
    }));

  // 2. Group by Zona / Delegacion
  const zonaMap: Record<string, {
    municipio: string;
    zonaDelegacion: string;
    redesC: number; intC: number;
    redesM: number; intM: number;
    redesJ: number; intJ: number;
    lideres: number;
    totInt: number;
    promotores: Set<string>;
  }> = {};

  rawRecords.forEach(r => {
    const key = `${r.municipio || "GENERAL"} - ${r.zonaDelegacion || "GENERAL"}`;
    if (!zonaMap[key]) {
      zonaMap[key] = {
        municipio: r.municipio || "GENERAL",
        zonaDelegacion: r.zonaDelegacion || "GENERAL",
        redesC: 0, intC: 0,
        redesM: 0, intM: 0,
        redesJ: 0, intJ: 0,
        lideres: 0,
        totInt: 0,
        promotores: new Set()
      };
    }
    const entry = zonaMap[key];
    entry.totInt++;
    if (r.isLider) entry.lideres++;
    if (r.promotor && r.promotor !== "SIN PROMOTOR") entry.promotores.add(r.promotor);

    if (r.type === "Ciudadanas") {
      entry.intC++;
      if (r.isLider) entry.redesC++;
    } else if (r.type === "MUCPAZ") {
      entry.intM++;
      if (r.isLider) entry.redesM++;
    } else if (r.type === "Juveniles") {
      entry.intJ++;
      if (r.isLider) entry.redesJ++;
    }
  });

  const tablaZona: RedesTablaZonaRow[] = Object.values(zonaMap)
    .map(e => ({
      municipio: e.municipio,
      zonaDelegacion: e.zonaDelegacion,
      redesCiudadanasCount: e.redesC,
      redesCiudadanasIntegrantes: e.intC,
      redesMucpazCount: e.redesM,
      redesMucpazIntegrantes: e.intM,
      redesJuvenilesCount: e.redesJ,
      redesJuvenilesIntegrantes: e.intJ,
      totalRedes: e.redesC + e.redesM + e.redesJ,
      totalIntegrantes: e.totInt,
      lideresCount: e.lideres,
      promotoresList: Array.from(e.promotores).sort()
    }))
    .sort((a, b) => b.totalIntegrantes - a.totalIntegrantes);

  // 3. Group by Promotor
  const promotorMap: Record<string, {
    promotor: string;
    zonas: Set<string>;
    redesC: number; intC: number;
    redesM: number; intM: number;
    redesJ: number; intJ: number;
    lideres: number;
    totInt: number;
  }> = {};

  rawRecords.forEach(r => {
    const p = r.promotor || "SIN PROMOTOR ASIGNADO";
    if (!promotorMap[p]) {
      promotorMap[p] = {
        promotor: p,
        zonas: new Set(),
        redesC: 0, intC: 0,
        redesM: 0, intM: 0,
        redesJ: 0, intJ: 0,
        lideres: 0,
        totInt: 0
      };
    }
    const entry = promotorMap[p];
    entry.totInt++;
    if (r.isLider) entry.lideres++;
    if (r.municipio || r.zonaDelegacion) {
      entry.zonas.add(`${r.municipio} (${r.zonaDelegacion})`);
    }

    if (r.type === "Ciudadanas") {
      entry.intC++;
      if (r.isLider) entry.redesC++;
    } else if (r.type === "MUCPAZ") {
      entry.intM++;
      if (r.isLider) entry.redesM++;
    } else if (r.type === "Juveniles") {
      entry.intJ++;
      if (r.isLider) entry.redesJ++;
    }
  });

  const tablaPromotor: RedesTablaPromotorRow[] = Object.values(promotorMap)
    .map(e => ({
      promotor: e.promotor,
      municipiosZonas: Array.from(e.zonas).sort(),
      redesCiudadanasCount: e.redesC,
      redesCiudadanasIntegrantes: e.intC,
      redesMucpazCount: e.redesM,
      redesMucpazIntegrantes: e.intM,
      redesJuvenilesCount: e.redesJ,
      redesJuvenilesIntegrantes: e.intJ,
      totalRedes: e.redesC + e.redesM + e.redesJ,
      totalIntegrantes: e.totInt,
      lideresCount: e.lideres
    }))
    .sort((a, b) => b.totalIntegrantes - a.totalIntegrantes);

  return { tablaAno, tablaZona, tablaPromotor };
}

export async function fetchAndBuildRedesObj(): Promise<RedesDataObj> {
  const allRecords: RedesRecord[] = [];

  for (const item of REDES_GIDS) {
    try {
      const url = `https://docs.google.com/spreadsheets/d/${REDES_SPREADSHEET_ID}/export?format=csv&gid=${item.gid}`;
      const res = await fetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 SSCBC-Dashboard/1.0',
          'Cache-Control': 'no-cache'
        }
      });
      if (res.ok) {
        const text = await res.text();
        const records = parseSingleRedesCSV(text, item.type);
        allRecords.push(...records);
      }
    } catch (err) {
      console.error(`Error fetching Redes CSV for ${item.type} (GID ${item.gid}):`, err);
    }
  }

  const summaries = computeRedesSummaries(allRecords);

  return {
    rawRecords: allRecords,
    tablaAno: summaries.tablaAno,
    tablaZona: summaries.tablaZona,
    tablaPromotor: summaries.tablaPromotor,
    lastUpdated: new Date().toISOString()
  };
}
