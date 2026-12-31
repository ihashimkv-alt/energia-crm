import * as XLSX from "xlsx";

export function exportRowsToExcel(
  rows: Record<string, unknown>[],
  fileName: string,
  sheetName = "Data"
) {
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName.slice(0, 31));
  const cleanName = fileName.endsWith(".xlsx") ? fileName : `${fileName}.xlsx`;
  XLSX.writeFile(wb, cleanName);
}

export async function parseSpreadsheetFile(file: File): Promise<{
  headers: string[];
  rows: Record<string, string>[];
}> {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: "array" });
  const firstSheet = wb.SheetNames[0];
  if (!firstSheet) return { headers: [], rows: [] };
  const ws = wb.Sheets[firstSheet];
  const raw = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, defval: "" });
  if (!raw.length) return { headers: [], rows: [] };

  // Find first non-empty header row
  let headerIdx = 0;
  for (let i = 0; i < Math.min(raw.length, 10); i++) {
    const r = raw[i] as unknown[];
    if (r.some((cell) => String(cell).trim().length > 0)) {
      headerIdx = i;
      break;
    }
  }

  const headerRow = (raw[headerIdx] as unknown[]).map((h, i) => {
    const s = String(h ?? "").trim();
    return s || `Column ${i + 1}`;
  });

  const rows: Record<string, string>[] = [];
  for (let i = headerIdx + 1; i < raw.length; i++) {
    const r = raw[i] as unknown[];
    if (!r || !r.some((cell) => String(cell ?? "").trim().length > 0)) continue;
    const obj: Record<string, string> = {};
    headerRow.forEach((h, idx) => {
      obj[h] = String(r[idx] ?? "").trim();
    });
    rows.push(obj);
  }
  return { headers: headerRow, rows };
}
