import { parse as parseCsvSync } from 'csv-parse/sync';
import ExcelJS from 'exceljs';

export interface ParsedSpreadsheetRow {
  rowNumber: number;
  raw: Record<string, unknown>;
  normalized: Record<string, string | null>;
}

function normalizeHeaderKey(header: string): string {
  return header
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

function cellValueToString(val: unknown): string | null {
  if (val === null || val === undefined) return null;
  if (val instanceof Date) {
    return val.toISOString().slice(0, 10);
  }
  if (typeof val === 'object') {
    const obj = val as Record<string, unknown>;
    if (obj.text !== undefined) return cellValueToString(obj.text);
    if (obj.result !== undefined) return cellValueToString(obj.result);
    if (Array.isArray(obj.richText)) {
      return obj.richText.map((r) => String((r as { text?: string }).text ?? '')).join('').trim() || null;
    }
  }
  const str = String(val).trim();
  return str.length === 0 || str === '-' || str.toLowerCase() === 'null' ? null : str;
}

export function parseNullableNumber(val: string | null | undefined): number | null {
  if (!val) return null;
  // Support Brazilian decimal comma (e.g., "1,72" or "172,5")
  const cleaned = val.replace(/\s+/g, '').replace(',', '.');
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

export function parseNullableInt(val: string | null | undefined): number | null {
  const num = parseNullableNumber(val);
  return num !== null ? Math.trunc(num) : null;
}

export function parseBooleanCell(val: string | null | undefined, defaultVal = false): boolean {
  if (!val) return defaultVal;
  const lower = val.trim().toLowerCase();
  return ['1', 'true', 'sim', 's', 'yes', 'y', 'verdadeiro'].includes(lower);
}

export function parseDateCell(val: string | null | undefined): string | null {
  if (!val) return null;
  const trimmed = val.trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(trimmed)) {
    return trimmed.slice(0, 10);
  }
  const brMatch = trimmed.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (brMatch) {
    const [, dd, mm, yyyy] = brMatch;
    return `${yyyy}-${mm}-${dd}`;
  }
  const parsed = new Date(trimmed);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toISOString().slice(0, 10);
  }
  return null;
}

export function pickCell(
  normalized: Record<string, string | null>,
  aliases: string[],
): string | null {
  for (const alias of aliases) {
    const k = normalizeHeaderKey(alias);
    if (normalized[k] !== undefined && normalized[k] !== null) {
      return normalized[k];
    }
  }
  return null;
}

export async function parseSpreadsheetBuffer(
  buffer: Buffer,
  filename: string,
): Promise<ParsedSpreadsheetRow[]> {
  const lowerName = filename.toLowerCase();

  if (lowerName.endsWith('.csv')) {
    const text = buffer.toString('utf8').replace(/^\uFEFF/, '');
    const firstLine = text.split(/\r?\n/)[0] ?? '';
    const semicolonCount = (firstLine.match(/;/g) ?? []).length;
    const commaCount = (firstLine.match(/,/g) ?? []).length;
    const delimiter = semicolonCount > 0 && semicolonCount >= commaCount ? ';' : ',';

    const records = parseCsvSync(text, {
      columns: true,
      skip_empty_lines: true,
      trim: true,
      delimiter,
      relax_column_count: true,
    }) as Array<Record<string, unknown>>;

    return records.map((raw, idx) => {
      const normalized: Record<string, string | null> = {};
      for (const [k, v] of Object.entries(raw)) {
        normalized[normalizeHeaderKey(k)] = cellValueToString(v);
      }
      return {
        rowNumber: idx + 2, // Header is row 1
        raw,
        normalized,
      };
    });
  }

  if (lowerName.endsWith('.xlsx')) {
    const workbook = new ExcelJS.Workbook();
    const arrayBuffer = buffer.buffer.slice(
      buffer.byteOffset,
      buffer.byteOffset + buffer.byteLength,
    ) as ArrayBuffer;
    await workbook.xlsx.load(arrayBuffer);

    const worksheet = workbook.worksheets[0];
    if (!worksheet) {
      return [];
    }

    const headerRow = worksheet.getRow(1);
    const headers: string[] = [];
    headerRow.eachCell({ includeEmpty: true }, (cell, colNumber) => {
      headers[colNumber] = cellValueToString(cell.value) ?? `col_${colNumber}`;
    });

    const rows: ParsedSpreadsheetRow[] = [];
    worksheet.eachRow({ includeEmpty: false }, (row, rowNumber) => {
      if (rowNumber === 1) return;
      const raw: Record<string, unknown> = {};
      const normalized: Record<string, string | null> = {};
      let hasAnyValue = false;

      headers.forEach((headerName, colIndex) => {
        if (!headerName) return;
        const val = cellValueToString(row.getCell(colIndex).value);
        raw[headerName] = val;
        normalized[normalizeHeaderKey(headerName)] = val;
        if (val !== null) hasAnyValue = true;
      });

      if (hasAnyValue) {
        rows.push({
          rowNumber,
          raw,
          normalized,
        });
      }
    });

    return rows;
  }

  throw new Error('Formato de planilha não suportado. Utilize arquivos .csv ou .xlsx.');
}
