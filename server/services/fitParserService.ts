import { ValidationError } from '../utils/errors.ts';
import {
  parseSpreadsheetBuffer,
  type ParsedSpreadsheetRow,
} from '../workers/spreadsheetParser.ts';

export type PhysicalSystemField =
  | 'ignore'
  | 'athlete_match'
  | 'session_date'
  | 'session_label'
  | 'duration_minutes'
  | 'total_distance_m'
  | 'meters_per_min'
  | 'max_speed_kmh'
  | 'hsr_p90_m'
  | 'sprints_p90'
  | 'high_intensity_pct'
  | 'accelerations_p90'
  | 'decelerations_p90'
  | 'player_load';

export interface ParsedFitTelemetryResult {
  mode: 'fit';
  sensorMode: '1hz';
  hardwareLabel: string;
  originalFilename: string;
  recordCount: number;
  sessionDate: string | null;
  durationMinutes: number;
  totalDistanceM: number;
  metersPerMin: number;
  maxSpeedKmh: number;
  hsrP90M: number;
  sprintsP90: number;
  highIntensityPct: number;
  accelerationsP90: null;
  decelerationsP90: null;
  playerLoad: null;
}

export interface ParsedSpreadsheetTelemetryResult {
  mode: 'spreadsheet';
  sensorMode: '10hz';
  hardwareLabel: string;
  originalFilename: string;
  sourceFormat: 'csv' | 'xlsx';
  rowCount: number;
  columns: Array<{
    columnName: string;
    sampleValue: string | null;
    suggestedField: PhysicalSystemField;
  }>;
  rows: Array<Record<string, string | null>>;
}

export type ParsedPhysicalFileResult =
  | ParsedFitTelemetryResult
  | ParsedSpreadsheetTelemetryResult;

interface FitFieldDef {
  fieldDefNum: number;
  size: number;
  baseType: number;
}

interface FitLocalDefinition {
  globalMesgNum: number;
  littleEndian: boolean;
  fields: FitFieldDef[];
  devFieldsSize: number;
}

const FIT_EPOCH_UNIX_SECONDS = 631065600; // 1989-12-31T00:00:00Z

function readUInt(buf: Buffer, offset: number, size: number, littleEndian: boolean): number | null {
  if (offset + size > buf.length) return null;
  if (size === 1) return buf.readUInt8(offset);
  if (size === 2) return littleEndian ? buf.readUInt16LE(offset) : buf.readUInt16BE(offset);
  if (size === 4) return littleEndian ? buf.readUInt32LE(offset) : buf.readUInt32BE(offset);
  return null;
}

export function parseFitBinaryBuffer(
  buf: Buffer,
  originalFilename: string,
  sprintThresholdKmh = 25.2,
): ParsedFitTelemetryResult {
  if (buf.length < 14) {
    throw new ValidationError('Arquivo .FIT inválido ou truncado (cabeçalho incompleto).');
  }

  const headerSize = buf.readUInt8(0);
  if (headerSize !== 12 && headerSize !== 14) {
    throw new ValidationError('Cabeçalho .FIT não reconhecido.');
  }

  const signature = buf.toString('ascii', 8, 12);
  if (signature !== '.FIT') {
    throw new ValidationError('Assinatura binária .FIT ausente no arquivo enviado.');
  }

  const dataSize = buf.readUInt32LE(4);
  const dataEnd = Math.min(buf.length, headerSize + dataSize);
  if (dataEnd <= headerSize) {
    throw new ValidationError('Arquivo .FIT não contém registros de dados válidos.');
  }

  let offset = headerSize;
  const localDefs = new Map<number, FitLocalDefinition>();

  let sessionElapsedSec = 0;
  let sessionDistanceM = 0;
  let sessionMaxSpeedKmh = 0;
  let sessionDate: string | null = null;
  let hardwareBrand = 'GPS 1Hz';

  let recordCount = 0;
  let prevTimestamp: number | null = null;
  let prevDistanceM: number | null = null;
  let lastRecordDistanceM = 0;
  let firstRecordTs: number | null = null;
  let lastRecordTs: number | null = null;

  let hsrDistanceM = 0;
  let maxRecordSpeedKmh = 0;
  let sprintCount = 0;
  let consecutiveAboveSprint = 0;
  let inSprintBout = false;

  const manufacturerNames: Record<number, string> = {
    1: 'Garmin',
    15: 'Wahoo',
    89: 'iGPSPORT',
    265: 'Bryton',
    281: 'Catapult',
    294: 'STATSports',
  };

  while (offset < dataEnd) {
    const recordHeader = buf.readUInt8(offset);
    offset += 1;

    // Compressed timestamp header (bit 7 = 1)
    if ((recordHeader & 0x80) !== 0) {
      const localMesgType = (recordHeader >> 5) & 0x03;
      const def = localDefs.get(localMesgType);
      if (!def) break;
      const recordBytes =
        def.fields.reduce((acc, f) => acc + f.size, 0) + def.devFieldsSize;
      if (offset + recordBytes > dataEnd) break;
      offset += recordBytes;
      continue;
    }

    const isDefinition = (recordHeader & 0x40) !== 0;
    const hasDevData = (recordHeader & 0x20) !== 0;
    const localMesgType = recordHeader & 0x0f;

    if (isDefinition) {
      if (offset + 5 > dataEnd) break;
      // reserved 1 byte
      const arch = buf.readUInt8(offset + 1);
      const littleEndian = arch === 0;
      const globalMesgNum = littleEndian
        ? buf.readUInt16LE(offset + 2)
        : buf.readUInt16BE(offset + 2);
      const numFields = buf.readUInt8(offset + 4);
      offset += 5;

      const fields: FitFieldDef[] = [];
      for (let i = 0; i < numFields; i += 1) {
        if (offset + 3 > dataEnd) break;
        fields.push({
          fieldDefNum: buf.readUInt8(offset),
          size: buf.readUInt8(offset + 1),
          baseType: buf.readUInt8(offset + 2),
        });
        offset += 3;
      }

      let devFieldsSize = 0;
      if (hasDevData && offset < dataEnd) {
        const numDevFields = buf.readUInt8(offset);
        offset += 1;
        for (let d = 0; d < numDevFields; d += 1) {
          if (offset + 3 > dataEnd) break;
          devFieldsSize += buf.readUInt8(offset + 1);
          offset += 3;
        }
      }

      localDefs.set(localMesgType, {
        globalMesgNum,
        littleEndian,
        fields,
        devFieldsSize,
      });
      continue;
    }

    // Data message
    const def = localDefs.get(localMesgType);
    if (!def) break;

    const totalFieldBytes = def.fields.reduce((acc, f) => acc + f.size, 0) + def.devFieldsSize;
    if (offset + totalFieldBytes > dataEnd) break;

    let fieldOffset = offset;
    let msgTimestamp: number | null = null;
    let msgDistanceM: number | null = null;
    let msgSpeedMs: number | null = null;
    let msgElapsedSec: number | null = null;
    let msgManufacturer: number | null = null;

    for (const f of def.fields) {
      const rawVal = readUInt(buf, fieldOffset, f.size, def.littleEndian);
      fieldOffset += f.size;

      if (rawVal === null) continue;
      // Skip FIT invalid sentinels
      if (f.size === 1 && rawVal === 0xff) continue;
      if (f.size === 2 && rawVal === 0xffff) continue;
      if (f.size === 4 && rawVal === 0xffffffff) continue;

      if (def.globalMesgNum === 0) {
        if (f.fieldDefNum === 1) msgManufacturer = rawVal;
        if (f.fieldDefNum === 4) msgTimestamp = rawVal;
      } else if (def.globalMesgNum === 18) {
        // Session summary
        if (f.fieldDefNum === 2) msgTimestamp = rawVal;
        if (f.fieldDefNum === 7 || f.fieldDefNum === 8) msgElapsedSec = rawVal / 1000;
        if (f.fieldDefNum === 9) msgDistanceM = rawVal / 100;
        if (f.fieldDefNum === 15 || f.fieldDefNum === 125) msgSpeedMs = rawVal / 1000;
      } else if (def.globalMesgNum === 20) {
        // 1Hz Record
        if (f.fieldDefNum === 253) msgTimestamp = rawVal;
        if (f.fieldDefNum === 5) msgDistanceM = rawVal / 100;
        if (f.fieldDefNum === 6 || f.fieldDefNum === 73) msgSpeedMs = rawVal / 1000;
      }
    }

    offset += totalFieldBytes;

    if (msgManufacturer !== null && manufacturerNames[msgManufacturer]) {
      hardwareBrand = `GPS 1Hz • ${manufacturerNames[msgManufacturer]}`;
    }

    if (msgTimestamp !== null && msgTimestamp > 10000000 && !sessionDate) {
      const iso = new Date((FIT_EPOCH_UNIX_SECONDS + msgTimestamp) * 1000)
        .toISOString()
        .slice(0, 10);
      sessionDate = iso;
    }

    if (def.globalMesgNum === 18) {
      if (msgElapsedSec && msgElapsedSec > sessionElapsedSec) sessionElapsedSec = msgElapsedSec;
      if (msgDistanceM && msgDistanceM > sessionDistanceM) sessionDistanceM = msgDistanceM;
      if (msgSpeedMs) {
        const kmh = msgSpeedMs * 3.6;
        if (kmh > sessionMaxSpeedKmh && kmh <= 45) sessionMaxSpeedKmh = kmh;
      }
    }

    if (def.globalMesgNum === 20) {
      recordCount += 1;
      if (msgTimestamp !== null) {
        if (firstRecordTs === null) firstRecordTs = msgTimestamp;
        lastRecordTs = msgTimestamp;
      }

      if (msgDistanceM !== null) {
        if (msgDistanceM > lastRecordDistanceM) lastRecordDistanceM = msgDistanceM;
      }

      // Compute speed from speed field or fallback from delta distance / delta time
      let speedKmh: number | null =
        msgSpeedMs !== null && msgSpeedMs * 3.6 <= 45 ? msgSpeedMs * 3.6 : null;

      if (
        speedKmh === null &&
        msgDistanceM !== null &&
        prevDistanceM !== null &&
        msgTimestamp !== null &&
        prevTimestamp !== null &&
        msgTimestamp > prevTimestamp
      ) {
        const dt = msgTimestamp - prevTimestamp;
        const dd = msgDistanceM - prevDistanceM;
        if (dt > 0 && dt <= 10 && dd >= 0) {
          const derived = (dd / dt) * 3.6;
          if (derived <= 45) speedKmh = derived;
        }
      }

      if (speedKmh !== null) {
        if (speedKmh > maxRecordSpeedKmh) maxRecordSpeedKmh = speedKmh;

        const dt =
          msgTimestamp !== null && prevTimestamp !== null && msgTimestamp > prevTimestamp && msgTimestamp - prevTimestamp <= 10
            ? msgTimestamp - prevTimestamp
            : 1;

        const stepDist =
          msgDistanceM !== null && prevDistanceM !== null && msgDistanceM >= prevDistanceM
            ? msgDistanceM - prevDistanceM
            : (speedKmh / 3.6) * dt;

        // High-Speed Running >= 19.8 km/h
        if (speedKmh >= 19.8) {
          hsrDistanceM += stepDist;
        }

        // Sprint bout >= sprintThresholdKmh sustained >= 2 consecutive samples
        if (speedKmh >= sprintThresholdKmh) {
          consecutiveAboveSprint += 1;
          if (consecutiveAboveSprint >= 2 && !inSprintBout) {
            sprintCount += 1;
            inSprintBout = true;
          }
        } else {
          consecutiveAboveSprint = 0;
          inSprintBout = false;
        }
      }

      if (msgTimestamp !== null) prevTimestamp = msgTimestamp;
      if (msgDistanceM !== null) prevDistanceM = msgDistanceM;
    }
  }

  const totalDistanceM = Number(Math.max(sessionDistanceM, lastRecordDistanceM).toFixed(0));
  const rawDurationSec =
    sessionElapsedSec > 0
      ? sessionElapsedSec
      : firstRecordTs !== null && lastRecordTs !== null && lastRecordTs > firstRecordTs
        ? lastRecordTs - firstRecordTs
        : recordCount;

  const durationMinutes = Number(Math.max(1, rawDurationSec / 60).toFixed(1));
  const maxSpeedKmh = Number(Math.max(sessionMaxSpeedKmh, maxRecordSpeedKmh).toFixed(1));

  if (totalDistanceM <= 0 && maxSpeedKmh <= 0 && recordCount === 0) {
    throw new ValidationError(
      'Arquivo .FIT lido, porém nenhum registro de distância ou velocidade GPS foi encontrado.',
    );
  }

  const metersPerMin =
    durationMinutes > 0 ? Number((totalDistanceM / durationMinutes).toFixed(1)) : 0;

  const scaleTo90 = durationMinutes >= 15 ? 90 / durationMinutes : 1;
  const hsrP90M = Number((hsrDistanceM * scaleTo90).toFixed(0));
  const sprintsP90 = Number((sprintCount * scaleTo90).toFixed(0));
  const highIntensityPct =
    totalDistanceM > 0
      ? Number(Math.min(100, (hsrDistanceM / totalDistanceM) * 100).toFixed(1))
      : 0;

  return {
    mode: 'fit',
    sensorMode: '1hz',
    hardwareLabel: hardwareBrand,
    originalFilename,
    recordCount,
    sessionDate,
    durationMinutes,
    totalDistanceM,
    metersPerMin,
    maxSpeedKmh,
    hsrP90M,
    sprintsP90,
    highIntensityPct,
    accelerationsP90: null,
    decelerationsP90: null,
    playerLoad: null,
  };
}

function suggestFieldForColumn(columnName: string): PhysicalSystemField {
  const norm = columnName
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

  if (norm.includes('atleta') || norm.includes('athlete') || norm.includes('player_name') || norm === 'nome') {
    return 'athlete_match';
  }
  if (norm === 'data' || norm.includes('session_date') || norm.includes('date')) {
    return 'session_date';
  }
  if (norm.includes('evento') || norm.includes('session') || norm.includes('partida') || norm.includes('treino')) {
    return 'session_label';
  }
  if (norm.includes('durat') || norm.includes('duracao') || norm === 'min' || norm.includes('minutes')) {
    return 'duration_minutes';
  }
  if (norm.includes('hsr') || norm.includes('high_speed') || norm.includes('alta_velocidade')) {
    return 'hsr_p90_m';
  }
  if (norm.includes('sprint')) {
    return 'sprints_p90';
  }
  if (norm.includes('max_speed') || norm.includes('vmax') || norm.includes('vel_max') || norm.includes('velocidade_max') || norm.includes('top_speed')) {
    return 'max_speed_kmh';
  }
  if (
    norm.includes('mpm') ||
    norm.includes('m_min') ||
    norm.includes('metros_min') ||
    norm.includes('metros_por_min') ||
    norm.includes('meters_per_min')
  ) {
    return 'meters_per_min';
  }
  if (norm.includes('dist')) {
    return 'total_distance_m';
  }
  if (norm.includes('high_int') || norm.includes('alta_int') || norm === 'hi_pct') {
    return 'high_intensity_pct';
  }
  if (norm.includes('desacel') || norm.includes('decel')) {
    return 'decelerations_p90';
  }
  if (norm.includes('acel') || norm.includes('accel') || norm.includes('acc_')) {
    return 'accelerations_p90';
  }
  if (norm.includes('load') || norm.includes('carga')) {
    return 'player_load';
  }
  return 'ignore';
}

export async function parsePhysicalUploadBuffer(
  buffer: Buffer,
  originalFilename: string,
  sprintThresholdKmh = 25.2,
): Promise<ParsedPhysicalFileResult> {
  const lower = originalFilename.toLowerCase();

  if (lower.endsWith('.fit')) {
    return parseFitBinaryBuffer(buffer, originalFilename, sprintThresholdKmh);
  }

  if (lower.endsWith('.csv') || lower.endsWith('.xlsx')) {
    const sourceFormat: 'csv' | 'xlsx' = lower.endsWith('.xlsx') ? 'xlsx' : 'csv';
    const parsedRows: ParsedSpreadsheetRow[] = await parseSpreadsheetBuffer(buffer, originalFilename);
    if (parsedRows.length === 0) {
      throw new ValidationError('A planilha enviada não possui linhas de dados preenchidas.');
    }

    const firstRaw = parsedRows[0].raw;
    const colNames = Object.keys(firstRaw).filter((k) => k.trim().length > 0);
    if (colNames.length === 0) {
      throw new ValidationError('Nenhuma coluna identificada na primeira linha da planilha.');
    }

    const columns = colNames.map((columnName) => ({
      columnName,
      sampleValue:
        firstRaw[columnName] !== null && firstRaw[columnName] !== undefined
          ? String(firstRaw[columnName])
          : null,
      suggestedField: suggestFieldForColumn(columnName),
    }));

    const rows = parsedRows.slice(0, 150).map((r) => {
      const out: Record<string, string | null> = {};
      for (const col of colNames) {
        const val = r.raw[col];
        out[col] = val !== null && val !== undefined ? String(val) : null;
      }
      return out;
    });

    return {
      mode: 'spreadsheet',
      sensorMode: '10hz',
      hardwareLabel: `GPS 10Hz+ • ${sourceFormat.toUpperCase()}`,
      originalFilename,
      sourceFormat,
      rowCount: rows.length,
      columns,
      rows,
    };
  }

  throw new ValidationError('Formato não suportado. Envie arquivos .FIT, .CSV ou .XLSX.');
}
