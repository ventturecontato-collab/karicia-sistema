import * as XLSX from "xlsx";

export interface ParsedBankTransaction {
  date: string; // YYYY-MM-DD
  description: string;
  amount: number;
  type: "credit" | "debit";
  balance?: number;
  raw: Record<string, string>;
}

export interface ColumnMapping {
  date: string;
  description: string;
  amount: string;
  type?: string;
  balance?: string;
}

export interface ParsedFileResult {
  transactions: ParsedBankTransaction[];
  headers?: string[];
  rawRows?: Record<string, string>[];
  needsMapping: boolean;
  fileType: "ofx" | "csv" | "xlsx";
}

// ── OFX Parser ──────────────────────────────────────────────
function parseOFX(content: string): ParsedFileResult {
  const transactions: ParsedBankTransaction[] = [];

  // Extract STMTTRN blocks
  const trxRegex = /<STMTTRN>([\s\S]*?)<\/STMTTRN>/gi;
  let match: RegExpExecArray | null;

  while ((match = trxRegex.exec(content)) !== null) {
    const block = match[1];

    const getTag = (tag: string): string => {
      // OFX can be SGML (no closing tags) or XML
      const xmlMatch = block.match(new RegExp(`<${tag}>([^<]+)</${tag}>`, "i"));
      if (xmlMatch) return xmlMatch[1].trim();
      const sgmlMatch = block.match(new RegExp(`<${tag}>(.+)`, "im"));
      if (sgmlMatch) return sgmlMatch[1].trim();
      return "";
    };

    const dtposted = getTag("DTPOSTED");
    const trnamt = getTag("TRNAMT");
    const name = getTag("NAME") || getTag("MEMO") || "Sem descrição";
    const amount = parseFloat(trnamt.replace(",", "."));

    if (!dtposted || isNaN(amount)) continue;

    // Parse OFX date: YYYYMMDD or YYYYMMDDHHMMSS
    const year = dtposted.substring(0, 4);
    const month = dtposted.substring(4, 6);
    const day = dtposted.substring(6, 8);
    const dateStr = `${year}-${month}-${day}`;

    transactions.push({
      date: dateStr,
      description: name,
      amount: Math.abs(amount),
      type: amount >= 0 ? "credit" : "debit",
      raw: { dtposted, trnamt, name },
    });
  }

  return { transactions, needsMapping: false, fileType: "ofx" };
}

// ── CSV Parser ──────────────────────────────────────────────
function parseCSVContent(content: string): { headers: string[]; rows: Record<string, string>[] } {
  // Detect separator
  const firstLine = content.split("\n")[0] || "";
  const separator = firstLine.includes(";") ? ";" : firstLine.includes("\t") ? "\t" : ",";

  const lines = content.split("\n").map((l) => l.trim()).filter(Boolean);
  if (lines.length < 2) return { headers: [], rows: [] };

  const headers = parseCsvLine(lines[0], separator);
  const rows: Record<string, string>[] = [];

  for (let i = 1; i < lines.length; i++) {
    const values = parseCsvLine(lines[i], separator);
    const row: Record<string, string> = {};
    headers.forEach((h, idx) => {
      row[h] = values[idx] || "";
    });
    rows.push(row);
  }

  return { headers, rows };
}

function parseCsvLine(line: string, sep: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === sep && !inQuotes) {
      result.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

// ── Excel Parser ──────────────────────────────────────────────
function parseExcelContent(buffer: ArrayBuffer): { headers: string[]; rows: Record<string, string>[] } {
  const workbook = XLSX.read(buffer, { type: "array" });
  const sheetName = workbook.SheetNames[0];
  const sheet = workbook.Sheets[sheetName];
  const jsonData = XLSX.utils.sheet_to_json<Record<string, any>>(sheet, { defval: "" });

  if (jsonData.length === 0) return { headers: [], rows: [] };

  const headers = Object.keys(jsonData[0]);
  const rows = jsonData.map((row) => {
    const r: Record<string, string> = {};
    headers.forEach((h) => {
      r[h] = String(row[h] ?? "");
    });
    return r;
  });

  return { headers, rows };
}

// ── Auto-detect column mapping ──────────────────────────────
export function autoDetectMapping(headers: string[]): Partial<ColumnMapping> {
  const mapping: Partial<ColumnMapping> = {};
  const lower = headers.map((h) => h.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""));

  const dateKeywords = ["data", "date", "dt", "dia", "vencimento"];
  const descKeywords = ["descricao", "desc", "description", "historico", "lancamento", "memo", "nome"];
  const amountKeywords = ["valor", "amount", "value", "vlr", "quantia", "montante"];
  const typeKeywords = ["tipo", "type", "natureza", "dc", "debito_credito"];
  const balanceKeywords = ["saldo", "balance", "saldo_final"];

  const find = (keywords: string[]) => {
    const idx = lower.findIndex((h) => keywords.some((k) => h.includes(k)));
    return idx >= 0 ? headers[idx] : undefined;
  };

  mapping.date = find(dateKeywords);
  mapping.description = find(descKeywords);
  mapping.amount = find(amountKeywords);
  mapping.type = find(typeKeywords);
  mapping.balance = find(balanceKeywords);

  return mapping;
}

// ── Date parsing ──────────────────────────────────────────────
export function parseDate(value: string, format: string): string | null {
  if (!value) return null;
  const clean = value.trim();

  try {
    if (format === "YYYY-MM-DD") {
      const m = clean.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
      if (m) return `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`;
    } else if (format === "DD/MM/YYYY") {
      const m = clean.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})/);
      if (m) return `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
    } else if (format === "MM/DD/YYYY") {
      const m = clean.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})/);
      if (m) return `${m[3]}-${m[1].padStart(2, "0")}-${m[2].padStart(2, "0")}`;
    }
  } catch {
    return null;
  }

  // Fallback: try ISO
  const d = new Date(clean);
  if (!isNaN(d.getTime())) {
    return d.toISOString().slice(0, 10);
  }
  return null;
}

// ── Amount parsing ──────────────────────────────────────────────
export function parseAmount(value: string): number {
  if (!value) return 0;
  let clean = value.replace(/[^\d,.\-+]/g, "");

  // Detect format: 1.234,56 vs 1,234.56
  const lastComma = clean.lastIndexOf(",");
  const lastDot = clean.lastIndexOf(".");

  if (lastComma > lastDot) {
    // Brazilian: 1.234,56 → remove dots, replace comma with dot
    clean = clean.replace(/\./g, "").replace(",", ".");
  } else if (lastDot > lastComma) {
    // US: 1,234.56 → remove commas
    clean = clean.replace(/,/g, "");
  } else if (lastComma >= 0) {
    clean = clean.replace(",", ".");
  }

  return parseFloat(clean) || 0;
}

// ── Apply mapping to raw rows ──────────────────────────────────
export function applyMapping(
  rows: Record<string, string>[],
  mapping: ColumnMapping,
  dateFormat: string
): ParsedBankTransaction[] {
  return rows
    .map((row) => {
      const dateStr = parseDate(row[mapping.date] || "", dateFormat);
      if (!dateStr) return null;

      const rawAmount = parseAmount(row[mapping.amount] || "0");
      let type: "credit" | "debit" = rawAmount >= 0 ? "credit" : "debit";

      // If type column exists, use it
      if (mapping.type && row[mapping.type]) {
        const t = row[mapping.type].toLowerCase();
        if (t.includes("deb") || t.includes("saida") || t === "d") type = "debit";
        else if (t.includes("cred") || t.includes("entrada") || t === "c") type = "credit";
      }

      const balance = mapping.balance ? parseAmount(row[mapping.balance] || "") : undefined;

      return {
        date: dateStr,
        description: row[mapping.description] || "Sem descrição",
        amount: Math.abs(rawAmount),
        type,
        balance: balance || undefined,
        raw: row,
      } as ParsedBankTransaction;
    })
    .filter(Boolean) as ParsedBankTransaction[];
}

// ── Main parse function ──────────────────────────────────────
export async function parseBankFile(file: File): Promise<ParsedFileResult> {
  const ext = file.name.split(".").pop()?.toLowerCase() || "";

  if (ext === "ofx") {
    const text = await file.text();
    return parseOFX(text);
  }

  if (ext === "csv" || ext === "txt") {
    const text = await file.text();
    const { headers, rows } = parseCSVContent(text);
    return { transactions: [], headers, rawRows: rows, needsMapping: true, fileType: "csv" };
  }

  if (ext === "xlsx" || ext === "xls") {
    const buffer = await file.arrayBuffer();
    const { headers, rows } = parseExcelContent(buffer);
    return { transactions: [], headers, rawRows: rows, needsMapping: true, fileType: "xlsx" };
  }

  throw new Error(`Formato de arquivo não suportado: .${ext}`);
}

// ── Detect date format from samples ──────────────────────────
export function detectDateFormat(samples: string[]): string {
  for (const s of samples) {
    const clean = s.trim();
    if (/^\d{4}-\d{1,2}-\d{1,2}/.test(clean)) return "YYYY-MM-DD";
    if (/^\d{1,2}\/\d{1,2}\/\d{4}/.test(clean)) {
      // Check if first part > 12 → DD/MM
      const first = parseInt(clean.split("/")[0]);
      if (first > 12) return "DD/MM/YYYY";
      // Default to DD/MM/YYYY for Brazilian context
      return "DD/MM/YYYY";
    }
  }
  return "DD/MM/YYYY";
}
