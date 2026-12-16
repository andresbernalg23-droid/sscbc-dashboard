import { RawRecord } from '../types';

function parseNum(val: any): number {
  if (val === undefined || val === null) return 0;
  const cleaned = String(val).replace(/,/g, '').replace(/\s/g, '').trim();
  const parsed = parseFloat(cleaned);
  return isNaN(parsed) ? 0 : parsed;
}

export function parseCSV(csvText: string): RawRecord[] {
  const lines = parseCSVToRows(csvText);
  if (lines.length <= 1) return [];

  // Skip header row (line 0)
  const headerRow = lines[0].map(h => 
    (h || '').toString().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim()
  );

  const findCol = (predicate: (h: string) => boolean, fallback: number): number => {
    const idx = headerRow.findIndex(predicate);
    return idx !== -1 ? idx : fallback;
  };

  const colDirResp = findCol(h => h.includes('dir') && h.includes('resp'), 1);
  const colRespAct = findCol(h => (h.includes('resp') && h.includes('act')) || h === 'responsable', 2);
  const colModPrev = findCol(h => h.includes('mod') && h.includes('prev'), 3);
  const colActOfer = findCol(h => h.includes('act') && h.includes('ofer'), 4);
  const colTema = findCol(h => h === 'tema' || h.startsWith('tema'), 5);
  const colZona = findCol(h => h === 'zona' || h.startsWith('zona'), 6);
  const colDia = findCol(h => h === 'dia' || h.includes('dia mes') || h === 'dia ', 8);
  const colMes = findCol(h => h === 'mes' || h.startsWith('mes'), 9);
  const colAno = findCol(h => h.includes('ano') || h.includes('año'), 10);
  const colInst = findCol(h => h.includes('inst') || h.includes('organismo'), 13);
  const colTipoPob = findCol(h => h.includes('tipo pob') || h.includes('poblacion'), 14);
  const colSector = findCol(h => h.includes('tipo de organismo') || h.includes('sector'), 16);
  const colM2 = findCol(h => h.includes('m2') || h.includes('grafiti'), 17);
  const colBasura = findCol(h => h.includes('basura') || h.includes('kg'), 18);
  const colMural = findCol(h => h.includes('mural'), 19);
  const colInterv = findCol(h => h.includes('intervenc') || h.includes('numero de inter'), 20);
  const colHombres = findCol(h => h.includes('hombres'), 21);
  const colMujeres = findCol(h => h.includes('mujeres'), 22);
  const colTop = findCol(h => h.includes('top_global') || h.includes('top global') || (h.includes('top') && !h.includes('hombres') && !h.includes('mujeres')), 23);
  const colColonia = findCol(h => h === 'colonia' || h.endsWith('colonia'), 31);
  const colAntecedentes = findCol(h => h.includes('antecedente'), 33);
  const colDesarrollo = findCol(h => h.includes('desarrollo'), 34);
  const colMapa = findCol(h => h.includes('mapa'), 37);
  const colFoto1 = findCol(h => h === 'fotografia' || h === 'foto' || (h.includes('fotograf') && !h.includes('1') && !h.includes('2') && !h.includes('3')), 38);
  const colFoto2 = findCol(h => h.includes('fotograf') && h.includes('1'), 39);
  const colFoto3 = findCol(h => h.includes('fotograf') && h.includes('2'), 40);
  const colFoto4 = findCol(h => h.includes('fotograf') && h.includes('3'), 41);

  const realData: RawRecord[] = [];

  for (let i = 1; i < lines.length; i++) {
    const r = lines[i];
    if (!r || r.length === 0 || (r.length === 1 && !r[0])) continue;

    const dirResp = String(r[colDirResp] || "").trim();
    const respActividad = String(r[colRespAct] || "").trim();
    const modPrev = String(r[colModPrev] || "").trim();
    const actOfer = String(r[colActOfer] || "").trim();
    const tema = String(r[colTema] || "").trim();
    const zona = String(r[colZona] || "").trim();
    const dia = String(r[colDia] || "").trim();
    const mes = String(r[colMes] || "").trim();
    const ano = String(r[colAno] || "").trim();
    const nombreInstOrganismo = String(r[colInst] || "").trim();
    const tipoPob = String(r[colTipoPob] || "").trim();
    const sector = String(r[colSector] || "").trim();
    const m2 = parseNum(r[colM2]);
    const basura = parseNum(r[colBasura]);
    const mural = parseNum(r[colMural]);
    const numInterv = parseNum(r[colInterv]);
    const hombres = parseNum(r[colHombres]);
    const mujeres = parseNum(r[colMujeres]);
    const topGlobal = parseNum(r[colTop]);
    const colonia = String(r[colColonia] || "").trim();
    const antecedentes = String(r[colAntecedentes] || "").trim();
    const desarrollo = String(r[colDesarrollo] || "").trim();
    const mapa = String(r[colMapa] || "").trim();
    const foto1 = String(r[colFoto1] || "").trim();
    const foto2 = String(r[colFoto2] || "").trim();
    const foto3 = String(r[colFoto3] || "").trim();
    const foto4 = String(r[colFoto4] || "").trim();

    realData.push({
      row: i + 1, // 1-indexed row number matching spreadsheet
      dirResp,
      respActividad,
      modPrev,
      actOfer,
      tema,
      zona,
      dia,
      mes,
      ano,
      sector,
      m2,
      basura,
      mural,
      numInterv,
      topGlobal,
      colonia,
      nombreInstOrganismo,
      antecedentes,
      desarrollo,
      hombres,
      mujeres,
      tipoPob,
      mapa,
      foto1,
      foto2,
      foto3,
      foto4
    });
  }

  return realData;
}

function parseCSVToRows(text: string): string[][] {
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentVal = '';
  let insideQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    const nextChar = text[i + 1];

    if (char === '"') {
      if (insideQuotes && nextChar === '"') {
        currentVal += '"';
        i++; // skip escaped quote
      } else {
        insideQuotes = !insideQuotes;
      }
    } else if (char === ',' && !insideQuotes) {
      currentRow.push(currentVal);
      currentVal = '';
    } else if ((char === '\r' || char === '\n') && !insideQuotes) {
      if (char === '\r' && nextChar === '\n') {
        i++; // skip \n
      }
      currentRow.push(currentVal);
      rows.push(currentRow);
      currentRow = [];
      currentVal = '';
    } else {
      currentVal += char;
    }
  }

  if (currentVal || currentRow.length > 0) {
    currentRow.push(currentVal);
    rows.push(currentRow);
  }

  return rows;
}
