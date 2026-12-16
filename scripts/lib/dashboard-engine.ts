import { RawRecord, PlaneacionData, CecoeDataObj, DashboardResponse, RedesDataObj } from '../types';
import { METAS_GLOBALES, METAS_ZONALES } from './config-programado';

const normCache = new Map<string, string>();

export const norm = (s: any): string => {
  const str = String(s || "");
  let cached = normCache.get(str);
  if (cached === undefined) {
    cached = str
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .trim()
      .replace(/\s+/g, " ");
    normCache.set(str, cached);
  }
  return cached;
};

export function getAccionCategory(d: RawRecord): string {
  const a = norm(d.actOfer);
  const t = norm(d.tema);

  if (a.includes('alarma') || a.includes('boton') || t.includes('alarma') || t.includes('boton')) {
    return "Instalación Botón de Alarma Vecinal";
  }
  if (a.includes('red') || a.includes('mucpaz') || a.includes('ciudadana') || t.includes('red') || t.includes('mucpaz') || t.includes('ciudadana')) {
    return "Redes Ciudadanas y Redes MUCPAZ";
  }
  if (a.includes('revision') || a.includes('inhibicion') || a.includes('inhinibicion') || a.includes('antireglamentaria')) {
    return "Revisión de Pertenencias";
  }
  if (a.includes('k9') || t.includes('k9') || a.includes('exhibicion') || t.includes('exhibicion')) {
    return "Apoyo exhibición k9";
  }
  if (a.includes('platica') || a.includes('capacitaci')) {
    return "Pláticas y/o Capacitaciones";
  }
  if (a.includes('espacio') || a.includes('marcha exploratoria')) {
    return "Recuperación de Espacios Públicos";
  }
  if (a.includes('campamento')) return "Campamentos";
  if (a.includes('foro')) return "Foros de Participación Ciudadana";
  if (a.includes('reunion') || a.includes('reuniones') || a.includes('coordinaci') || a.includes('convenio') || a.includes('punto naranja')) {
    return "Reuniones de coordinación con los diversos sectores";
  }
  if (a.includes('difusion') || a.includes('juguete')) {
    return "Campaña de Difusión";
  }
  if (a.includes('deportiv') || t.includes('deportiv')) {
    return "Eventos Deportivos";
  }
  if (a.includes('feria')) return "Ferias de Proximidad Ciudadana";
  if (a.includes('externo') || a.includes('convivencia familiar')) {
    return "Participación en eventos externos";
  }
  
  return "Otras Actividades";
}

export function matchMunicipioEstrategico(d: RawRecord, municipioTarget: string): boolean {
  const z = norm(d.zona || "");
  const c = norm(d.colonia || "");
  const m = norm(municipioTarget);

  const isRumorosa = z.includes("rumorosa") || c.includes("rumorosa");
  const isHongo = z.includes("hongo") || c.includes("hongo");
  const isVallePalmas = z.includes("valle de las palmas") || c.includes("valle de las palmas");
  const isSanFelipe = z.includes("felipe") || c.includes("felipe");
  const isSanQuintin = z.includes("quintin") || c.includes("quintin");
  const isRosarito = z.includes("rosarito") || c.includes("rosarito");

  if (m.includes("rumorosa")) return isRumorosa;
  if (m.includes("hongo")) return isHongo;
  if (m.includes("valle de las palmas")) return isVallePalmas;
  if (m.includes("felipe")) return isSanFelipe;
  if (m.includes("quintin")) return isSanQuintin;
  if (m.includes("rosarito")) return isRosarito;

  if (m === "tecate") {
    const matchZ = z.includes("tecate");
    const matchC = !z && c.includes("tecate");
    return (matchZ || matchC) && !isRumorosa && !isHongo && !isVallePalmas;
  }
  if (m === "tijuana") {
    const matchZ = z.includes("tijuana");
    const matchC = !z && c.includes("tijuana");
    return (matchZ || matchC) && !isVallePalmas && !isRosarito;
  }
  if (m === "mexicali") {
    const matchZ = z.includes("mexicali");
    const matchC = !z && c.includes("mexicali");
    return (matchZ || matchC) && !isSanFelipe && !isRumorosa && !isHongo;
  }
  if (m === "ensenada") {
    const matchZ = z.includes("ensenada");
    const matchC = !z && c.includes("ensenada");
    return (matchZ || matchC) && !isSanQuintin && !isRosarito;
  }

  return z.includes(m);
}

export function checkYear(anoStr: any, targetYear: string | number): boolean {
  const a = String(anoStr || "").trim();
  const t = String(targetYear);
  return a === t || a.includes(t) || a === t.substring(2);
}

export function computePlaneacionData(realData: RawRecord[]): PlaneacionData {
  const data25_26 = realData.filter(d => checkYear(d.ano, 2025) || checkYear(d.ano, 2026));

  const accionesCatalog = [
    "Pláticas y/o Capacitaciones",
    "Recuperación de Espacios Públicos",
    "Instalación Botón de Alarma Vecinal",
    "Campamentos",
    "Foros de Participación Ciudadana",
    "Reuniones de coordinación con los diversos sectores",
    "Redes Ciudadanas y Redes MUCPAZ",
    "Campaña de Difusión",
    "Apoyo exhibición k9",
    "Revisión de Pertenencias",
    "Eventos Deportivos",
    "Ferias de Proximidad Ciudadana",
    "Participación en eventos externos",
    "Otras Actividades"
  ];

  const tablaAccion = accionesCatalog.map(col0 => {
    const dFilt = data25_26.filter(d => getAccionCategory(d) === col0);
    let finalObs = "";
    const nNorm = norm(col0);

    if (nNorm.includes('campamento') || nNorm.includes('foro') || nNorm.includes('deportivo')) {
      const mpiosList = Array.from(new Set(dFilt.map(d => d.zona.trim()).filter(z => z !== "")));
      finalObs = mpiosList.length > 0 ? "Municipios: " + mpiosList.join(", ") + "." : "";
    } else if (nNorm.includes('red') || nNorm.includes('mucpaz')) {
      let countMucpaz = 0;
      let countCiudadana = 0;
      dFilt.forEach(d => {
        const ao = norm(d.actOfer);
        const t = norm(d.tema);
        if (ao.includes('mucpaz') || t.includes('mucpaz')) {
          countMucpaz += d.numInterv;
        } else {
          countCiudadana += d.numInterv;
        }
      });
      finalObs = `En el periodo registrado se obtuvieron: ${countCiudadana} Redes Ciudadanas y ${countMucpaz} Redes MUCPAZ.`;
    } else if (nNorm.includes('feria')) {
      const mpiosFeria: Record<string, Set<string>> = {};
      dFilt.forEach(d => {
        const m = d.zona.trim();
        const c = d.colonia.trim();
        if (m) {
          if (!mpiosFeria[m]) mpiosFeria[m] = new Set();
          if (c) mpiosFeria[m].add(c);
        }
      });
      const partesFeria: string[] = [];
      for (const m in mpiosFeria) {
        const cols = Array.from(mpiosFeria[m]).filter(x => x);
        if (cols.length > 0) {
          partesFeria.push(`${m} (${cols.join(", ")})`);
        } else {
          partesFeria.push(`${m}`);
        }
      }
      finalObs = partesFeria.length > 0 ? "Realizado en: " + partesFeria.join("; ") + "." : "";
    }

    return {
      accion: col0,
      actividades: dFilt.reduce((s, d) => s + d.numInterv, 0),
      atenciones: dFilt.reduce((s, d) => s + d.topGlobal, 0),
      observaciones: finalObs
    };
  });

  const sectoresCatalog = [
    { label: "Centro Educativo", match: (s: string) => s.includes("educativ") || s.includes("centro") },
    { label: "Civil", match: (s: string) => s.includes("civil") || s.includes("sociedad") },
    { label: "Privado", match: (s: string) => s.includes("privado") },
    { label: "Gubernamental", match: (s: string) => s.includes("gubernamental") },
    { label: "Comunidad", match: (s: string) => s.includes("comunidad") }
  ];

  const tablaSector = sectoresCatalog.map(sec => {
    const dFilt = data25_26.filter(d => sec.match(norm(d.sector)));
    return {
      sector: sec.label,
      acciones: dFilt.reduce((s, d) => s + d.numInterv, 0),
      atenciones: dFilt.reduce((s, d) => s + d.topGlobal, 0)
    };
  });

  const municipiosCatalog = [
    "MEXICALI",
    "SAN FELIPE",
    "TIJUANA",
    "TECATE",
    "LA RUMOROSA",
    "EL HONGO",
    "VALLE DE LAS PALMAS",
    "PLAYAS DE ROSARITO",
    "ENSENADA",
    "SAN QUINTÍN"
  ];

  const tabla2025_2026 = municipiosCatalog.map(col0 => {
    const dFilt = data25_26.filter(d => matchMunicipioEstrategico(d, col0));
    const setCols = new Set<string>();
    dFilt.forEach(d => {
      const rawCol = String(d.colonia || "");
      if (rawCol.trim()) {
        const parts = rawCol.split(/[,;/]/);
        parts.forEach(p => {
          const t = p.trim().toUpperCase();
          if (t) setCols.add(t);
        });
      }
    });
    const coloniasList = Array.from(setCols).sort();
    return {
      municipio: col0,
      acciones: dFilt.reduce((s, d) => s + d.numInterv, 0),
      m2: dFilt.reduce((s, d) => s + d.m2, 0),
      basura: dFilt.reduce((s, d) => s + d.basura, 0),
      atenciones: dFilt.reduce((s, d) => s + d.topGlobal, 0),
      colonias: setCols.size,
      coloniasList
    };
  });

  const tabla2026 = municipiosCatalog.map(col0 => {
    const dFilt = realData.filter(d => checkYear(d.ano, 2026) && matchMunicipioEstrategico(d, col0));
    const setCols = new Set<string>();
    dFilt.forEach(d => {
      const rawCol = String(d.colonia || "");
      if (rawCol.trim()) {
        const parts = rawCol.split(/[,;/]/);
        parts.forEach(p => {
          const t = p.trim().toUpperCase();
          if (t) setCols.add(t);
        });
      }
    });
    const coloniasList = Array.from(setCols).sort();
    return {
      municipio: col0,
      acciones: dFilt.reduce((s, d) => s + d.numInterv, 0),
      m2: dFilt.reduce((s, d) => s + d.m2, 0),
      basura: dFilt.reduce((s, d) => s + d.basura, 0),
      atenciones: dFilt.reduce((s, d) => s + d.topGlobal, 0),
      colonias: setCols.size,
      coloniasList
    };
  });

  const modelosCatalog = [
    { label: "MODELO INTEGRAL DE LAS JUVENTUDES", match: (m: string) => m.includes("juventud") },
    { label: "MODELO INTEGRAL DE LA NIÑEZ", match: (m: string) => m.includes("ninez") },
    { label: "MODELO DE PREVENCIÓN A LAS ADICCIONES", match: (m: string) => m.includes("adiccion") },
    { label: "MODELO ESCOLAR DE PREVENCIÓN DE LA VIOLENCIA Y LA DELINCUENCIA", match: (m: string) => m.includes("escolar") },
    { label: "MODELO DE URBANISMO PARA LA PREVENCIÓN Y LA CONVIVENCIA", match: (m: string) => m.includes("urbanismo") },
    { label: "MODELO DE PREVENCIÓN SOCIAL DE LA VIOLENCIA CON PARTICIPACIÓN CIUDADANA", match: (m: string) => m.includes("participacion") || m.includes("participaci") || (m.includes("social") && m.includes("participa")) },
    { label: "MODELO DE CULTURA DE LA LEGALIDAD", match: (m: string) => m.includes("legalidad") },
    { label: "MODELO DE PREVENCIÓN DEL DELITO DE TRATA DE PERSONAS", match: (m: string) => m.includes("trata") },
    { label: "MODELO DE IGUALDAD CON PERSPECTIVA DE GÉNERO", match: (m: string) => m.includes("genero") || m.includes("igualdad") }
  ];

  const tablaModelo = modelosCatalog.map(mod => {
    const dFilt = data25_26.filter(d => mod.match(norm(d.modPrev)));
    return {
      modelo: mod.label,
      acciones: dFilt.reduce((s, d) => s + d.numInterv, 0),
      atenciones: dFilt.reduce((s, d) => s + d.topGlobal, 0)
    };
  });

  return {
    tablaAccion,
    tablaSector,
    tabla2025_2026,
    tabla2026,
    tablaModelo
  };
}

export function getBCToday(): { day: number; monthStr: string; monthNum: number; year: string; fullDateStr: string } {
  const now = new Date();
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/Tijuana',
      day: 'numeric',
      month: 'numeric',
      year: 'numeric'
    }).formatToParts(now);

    const day = parseInt(parts.find(p => p.type === 'day')?.value || String(now.getDate()), 10);
    const monthNum = parseInt(parts.find(p => p.type === 'month')?.value || String(now.getMonth() + 1), 10) - 1;
    const year = parts.find(p => p.type === 'year')?.value || String(now.getFullYear());

    const mesesNombres = [
      "ENERO", "FEBRERO", "MARZO", "ABRIL", "MAYO", "JUNIO",
      "JULIO", "AGOSTO", "SEPTIEMBRE", "OCTUBRE", "NOVIEMBRE", "DICIEMBRE"
    ];
    const monthStr = mesesNombres[monthNum] || "ENERO";

    return {
      day,
      monthStr,
      monthNum,
      year,
      fullDateStr: `${day} de ${monthStr.toLowerCase()} de ${year}`
    };
  } catch (e) {
    const day = now.getDate();
    const monthNum = now.getMonth();
    const year = String(now.getFullYear());
    const mesesNombres = [
      "ENERO", "FEBRERO", "MARZO", "ABRIL", "MAYO", "JUNIO",
      "JULIO", "AGOSTO", "SEPTIEMBRE", "OCTUBRE", "NOVIEMBRE", "DICIEMBRE"
    ];
    const monthStr = mesesNombres[monthNum] || "ENERO";
    return {
      day,
      monthStr,
      monthNum,
      year,
      fullDateStr: `${day} de ${monthStr.toLowerCase()} de ${year}`
    };
  }
}

const MONTH_INDEX_MAP: Record<string, number> = {
  enero: 1, febrero: 2, marzo: 3, abril: 4, mayo: 5, junio: 6,
  julio: 7, agosto: 8, septiembre: 9, octubre: 10, noviembre: 11, diciembre: 12
};

function getMonthIndex(mStr: string): number {
  const normalized = norm(mStr);
  for (const [name, num] of Object.entries(MONTH_INDEX_MAP)) {
    if (normalized.includes(name)) return num;
  }
  const parsed = parseInt(normalized, 10);
  if (!isNaN(parsed) && parsed >= 1 && parsed <= 12) return parsed;
  return 0;
}

export function computeCecoeData(
  realData: RawRecord[],
  targetDay?: number,
  targetMonth?: string,
  targetYear?: string
): CecoeDataObj {
  const bcToday = getBCToday();
  const tDay = targetDay !== undefined ? targetDay : bcToday.day;
  const tMonthStr = targetMonth ? targetMonth.trim() : bcToday.monthStr;
  const tYear = targetYear ? String(targetYear).trim() : bcToday.year;

  // Fecha actual en Baja California (AAAAMMDD) y fechas de inicio para los totales acumulados de CECOE
  const todayDateInt = parseInt(bcToday.year, 10) * 10000 + (bcToday.monthNum + 1) * 100 + bcToday.day;
  const tjStartDateInt = 20250318; // Tijuana Total: 18 de marzo de 2025
  const mxlStartDateInt = 20260311; // Mexicali Total: 11 de marzo de 2026

  const cecoeTjTotal: Record<string, { i: number; kg: number; m2: number; t: number }> = {
    "Playas de Rosarito": { i: 0, kg: 0, m2: 0, t: 0 },
    "Tecate": { i: 0, kg: 0, m2: 0, t: 0 },
    "Tijuana": { i: 0, kg: 0, m2: 0, t: 0 }
  };

  const cecoeTjHoy: Record<string, { i: number; kg: number; m2: number; t: number; fotos: string[] }> = {
    "Playas de Rosarito": { i: 0, kg: 0, m2: 0, t: 0, fotos: [] },
    "Tecate": { i: 0, kg: 0, m2: 0, t: 0, fotos: [] },
    "Tijuana": { i: 0, kg: 0, m2: 0, t: 0, fotos: [] }
  };

  const cecoeMxlTotal: Record<string, { i: number; kg: number; m2: number; t: number }> = {
    "Mexicali": { i: 0, kg: 0, m2: 0, t: 0 }
  };

  const cecoeMxlHoy: Record<string, { i: number; kg: number; m2: number; t: number; fotos: string[] }> = {
    "Mexicali": { i: 0, kg: 0, m2: 0, t: 0, fotos: [] }
  };

  realData.forEach(d => {
    const z = norm(d.zona);
    const isTj = z.includes("tijuana");
    const isRos = z.includes("rosarito");
    const isTec = z.includes("tecate");
    const isMxl = z.includes("mexicali");

    const rowDay = parseInt(d.dia, 10);
    const rowMonth = norm(d.mes);
    const targetMonthNorm = norm(tMonthStr);
    const rowYear = String(d.ano || "").trim();

    const isHoy = rowDay === tDay && 
      (rowMonth === targetMonthNorm || rowMonth.includes(targetMonthNorm) || targetMonthNorm.includes(rowMonth)) && 
      (rowYear === tYear || rowYear.includes(tYear) || rowYear === tYear.substring(2));

    // Tijuana Total: ciclo operativo empezó el 18 de marzo de 2025 hasta la fecha de hoy
    // con información de Tijuana, Playas de Rosarito y Tecate
    const yNum = parseInt(d.ano, 10);
    const mNum = getMonthIndex(d.mes);
    const mNorm = norm(d.mes);
    const dNum = parseInt(d.dia, 10);

    let isTjPeriod = false;
    if (!isNaN(yNum) && mNum > 0 && !isNaN(dNum)) {
      const dt = yNum * 10000 + mNum * 100 + dNum;
      isTjPeriod = dt >= tjStartDateInt && dt <= todayDateInt;
    } else if (!isNaN(yNum) && mNum > 0) {
      if (yNum === 2025) {
        if (mNum > 3) isTjPeriod = true;
        else if (mNum === 3) isTjPeriod = d.row >= 14741;
      } else if (yNum > 2025 && yNum <= parseInt(bcToday.year, 10)) {
        isTjPeriod = true;
      }
    } else if (d.row >= 14741) {
      isTjPeriod = true;
    }

    // Mexicali Total: ciclo operativo desde el 11 de marzo de 2026 hasta la fecha de hoy, solo Mexicali
    let isMxlPeriod = false;
    if (!isNaN(yNum) && mNum > 0 && !isNaN(dNum)) {
      const dt = yNum * 10000 + mNum * 100 + dNum;
      isMxlPeriod = dt >= mxlStartDateInt && dt <= todayDateInt;
    } else if (!isNaN(yNum) && mNum > 0) {
      if (yNum === 2026) {
        if (mNum > 3 && mNum <= (bcToday.monthNum + 1)) isMxlPeriod = true;
        else if (mNum === 3) isMxlPeriod = d.row >= 20974;
      }
    }

    if (isTjPeriod) {
      if (isTj) {
        cecoeTjTotal["Tijuana"].i += d.numInterv;
        cecoeTjTotal["Tijuana"].kg += d.basura;
        cecoeTjTotal["Tijuana"].m2 += d.m2;
        cecoeTjTotal["Tijuana"].t += d.topGlobal;
      } else if (isRos) {
        cecoeTjTotal["Playas de Rosarito"].i += d.numInterv;
        cecoeTjTotal["Playas de Rosarito"].kg += d.basura;
        cecoeTjTotal["Playas de Rosarito"].m2 += d.m2;
        cecoeTjTotal["Playas de Rosarito"].t += d.topGlobal;
      } else if (isTec) {
        cecoeTjTotal["Tecate"].i += d.numInterv;
        cecoeTjTotal["Tecate"].kg += d.basura;
        cecoeTjTotal["Tecate"].m2 += d.m2;
        cecoeTjTotal["Tecate"].t += d.topGlobal;
      }
    }

    // Mexicali Total: solo Mexicali (11 marzo 2026 a la fecha de hoy)
    if (isMxlPeriod) {
      if (isMxl) {
        cecoeMxlTotal["Mexicali"].i += d.numInterv;
        cecoeMxlTotal["Mexicali"].kg += d.basura;
        cecoeMxlTotal["Mexicali"].m2 += d.m2;
        cecoeMxlTotal["Mexicali"].t += d.topGlobal;
      }
    }

    if (isHoy) {
      const fotosArray = [d.foto1, d.foto2, d.foto3, d.foto4].filter(f => f && f.trim() !== "");
      if (isTj) {
        cecoeTjHoy["Tijuana"].i += d.numInterv;
        cecoeTjHoy["Tijuana"].kg += d.basura;
        cecoeTjHoy["Tijuana"].m2 += d.m2;
        cecoeTjHoy["Tijuana"].t += d.topGlobal;
        cecoeTjHoy["Tijuana"].fotos.push(...fotosArray);
      } else if (isRos) {
        cecoeTjHoy["Playas de Rosarito"].i += d.numInterv;
        cecoeTjHoy["Playas de Rosarito"].kg += d.basura;
        cecoeTjHoy["Playas de Rosarito"].m2 += d.m2;
        cecoeTjHoy["Playas de Rosarito"].t += d.topGlobal;
        cecoeTjHoy["Playas de Rosarito"].fotos.push(...fotosArray);
      } else if (isTec) {
        cecoeTjHoy["Tecate"].i += d.numInterv;
        cecoeTjHoy["Tecate"].kg += d.basura;
        cecoeTjHoy["Tecate"].m2 += d.m2;
        cecoeTjHoy["Tecate"].t += d.topGlobal;
        cecoeTjHoy["Tecate"].fotos.push(...fotosArray);
      } else if (isMxl) {
        cecoeMxlHoy["Mexicali"].i += d.numInterv;
        cecoeMxlHoy["Mexicali"].kg += d.basura;
        cecoeMxlHoy["Mexicali"].m2 += d.m2;
        cecoeMxlHoy["Mexicali"].t += d.topGlobal;
        cecoeMxlHoy["Mexicali"].fotos.push(...fotosArray);
      }
    }
  });

  return {
    tjTotal: cecoeTjTotal,
    tjHoy: cecoeTjHoy,
    mxlTotal: cecoeMxlTotal,
    mxlHoy: cecoeMxlHoy,
    hoyStr: `${tDay} de ${tMonthStr.toLowerCase()} de ${tYear}`
  };
}

export function buildDashboardResponse(realData: RawRecord[], sheetUrl: string, redesDataObj?: RedesDataObj): DashboardResponse {
  const planeacionData = computePlaneacionData(realData);
  const cecoeDataObj = computeCecoeData(realData);

  return {
    realData,
    metasGlobales: METAS_GLOBALES,
    metasZonales: METAS_ZONALES,
    planeacionData,
    cecoeDataObj,
    redesDataObj,
    sheetUrl,
    lastUpdated: new Date().toISOString(),
    isCached: true
  };
}
