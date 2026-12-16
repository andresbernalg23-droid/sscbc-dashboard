export interface RawRecord {
  row: number;
  dirResp: string;
  respActividad: string;
  modPrev: string;
  actOfer: string;
  tema: string;
  zona: string;
  dia: string;
  mes: string;
  ano: string;
  sector: string;
  m2: number;
  basura: number;
  mural: number;
  numInterv: number;
  topGlobal: number;
  colonia: string;
  nombreInstOrganismo?: string;
  antecedentes?: string;
  desarrollo?: string;
  hombres: number;
  mujeres: number;
  tipoPob: string;
  mapa?: string;
  foto1: string;
  foto2: string;
  foto3: string;
  foto4: string;
}

export type DirectionId = 'd1' | 'd2' | 'd3' | 'd4';
export type ZoneGroup = 1 | 2 | 3;

export interface MetasDirection {
  [key: string]: number[][]; // array of 12-month arrays
}

export interface MetasZonales {
  1: { d1: number[][]; d2: number[][]; d3: number[][]; d4?: number[][] };
  2: { d1: number[][]; d2: number[][]; d3: number[][]; d4?: number[][] };
  3: { d1: number[][]; d2: number[][]; d3: number[][]; d4?: number[][] };
}

export interface MetasGlobales {
  d1: number[][];
  d2: number[][];
  d3: number[][];
  d4?: number[][];
}

export interface TablaAccionRow {
  accion: string;
  actividades: number;
  atenciones: number;
  observaciones: string;
}

export interface TablaSectorRow {
  sector: string;
  acciones: number;
  atenciones: number;
}

export interface TablaMunicipioRow {
  municipio: string;
  acciones: number;
  m2: number;
  basura: number;
  atenciones: number;
  colonias: number;
  coloniasList?: string[];
}

export interface TablaModeloRow {
  modelo: string;
  acciones: number;
  atenciones: number;
}

export interface PlaneacionData {
  tablaAccion: TablaAccionRow[];
  tablaSector: TablaSectorRow[];
  tabla2025_2026: TablaMunicipioRow[];
  tabla2026: TablaMunicipioRow[];
  tablaModelo: TablaModeloRow[];
}

export interface CecoeStat {
  i: number;
  kg: number;
  m2: number;
  t: number;
  fotos?: string[];
}

export interface CecoeDataObj {
  tjTotal: Record<string, CecoeStat>;
  tjHoy: Record<string, CecoeStat>;
  mxlTotal: Record<string, CecoeStat>;
  mxlHoy: Record<string, CecoeStat>;
  hoyStr: string;
}

export interface RedesRecord {
  type: 'Ciudadanas' | 'MUCPAZ' | 'Juveniles';
  noControl: string;
  fechaCreacion: string;
  year: string;
  municipio: string;
  nombreRed: string;
  inicioSeguimiento: string;
  isLider: boolean;
  nombreCompleto: string;
  sexo: 'M' | 'H' | '';
  ocupacion: string;
  escolaridad: string;
  colonia: string;
  zonaDelegacion: string;
  promotor: string;
}

export interface RedesTablaAnoRow {
  year: string;
  redesCiudadanasCount: number;
  redesCiudadanasIntegrantes: number;
  redesMucpazCount: number;
  redesMucpazIntegrantes: number;
  redesJuvenilesCount: number;
  redesJuvenilesIntegrantes: number;
  totalRedes: number;
  totalIntegrantes: number;
  lideresCount: number;
  mujeresCount: number;
  hombresCount: number;
}

export interface RedesTablaZonaRow {
  municipio: string;
  zonaDelegacion: string;
  redesCiudadanasCount: number;
  redesCiudadanasIntegrantes: number;
  redesMucpazCount: number;
  redesMucpazIntegrantes: number;
  redesJuvenilesCount: number;
  redesJuvenilesIntegrantes: number;
  totalRedes: number;
  totalIntegrantes: number;
  lideresCount: number;
  promotoresList: string[];
}

export interface RedesTablaPromotorRow {
  promotor: string;
  municipiosZonas: string[];
  redesCiudadanasCount: number;
  redesCiudadanasIntegrantes: number;
  redesMucpazCount: number;
  redesMucpazIntegrantes: number;
  redesJuvenilesCount: number;
  redesJuvenilesIntegrantes: number;
  totalRedes: number;
  totalIntegrantes: number;
  lideresCount: number;
}

export interface RedesDataObj {
  rawRecords: RedesRecord[];
  tablaAno: RedesTablaAnoRow[];
  tablaZona: RedesTablaZonaRow[];
  tablaPromotor: RedesTablaPromotorRow[];
  lastUpdated?: string;
}

export interface DashboardResponse {
  realData: RawRecord[];
  metasGlobales: MetasGlobales;
  metasZonales: MetasZonales;
  planeacionData: PlaneacionData;
  cecoeDataObj: CecoeDataObj;
  redesDataObj?: RedesDataObj;
  sheetUrl: string;
  lastUpdated?: string;
  isCached?: boolean;
}

export type TabType = 'general' | 'zonas' | 'planeacion' | 'cecoe' | 'redes' | 'poa2026';
