import type { FinancialTransaction } from "@/types/clinic";

export interface BankTx {
  id: string;
  date: string;
  description: string;
  amount: number;
  type: "credit" | "debit";
  status: string;
}

export interface MatchSuggestion {
  bankTxId: string;
  systemTxId: string;
  confidence: number;
  reason: string;
}

// ── Text similarity (Jaro-Winkler simplified) ────────────────
function normalize(str: string): string {
  return str
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, "")
    .trim();
}

function jaroSimilarity(s1: string, s2: string): number {
  if (s1 === s2) return 1;
  const len1 = s1.length;
  const len2 = s2.length;
  if (len1 === 0 || len2 === 0) return 0;

  const matchDist = Math.floor(Math.max(len1, len2) / 2) - 1;
  const s1Matches = new Array(len1).fill(false);
  const s2Matches = new Array(len2).fill(false);
  let matches = 0;
  let transpositions = 0;

  for (let i = 0; i < len1; i++) {
    const start = Math.max(0, i - matchDist);
    const end = Math.min(i + matchDist + 1, len2);
    for (let j = start; j < end; j++) {
      if (s2Matches[j] || s1[i] !== s2[j]) continue;
      s1Matches[i] = true;
      s2Matches[j] = true;
      matches++;
      break;
    }
  }

  if (matches === 0) return 0;

  let k = 0;
  for (let i = 0; i < len1; i++) {
    if (!s1Matches[i]) continue;
    while (k < len2 && !s2Matches[k]) k++;
    if (k < len2 && s1[i] !== s2[k]) transpositions++;
    k++;
  }

  return (matches / len1 + matches / len2 + (matches - transpositions / 2) / matches) / 3;
}

export function similarityScore(str1: string, str2: string): number {
  const n1 = normalize(str1);
  const n2 = normalize(str2);

  // Check word overlap
  const words1 = new Set(n1.split(/\s+/));
  const words2 = new Set(n2.split(/\s+/));
  const intersection = [...words1].filter((w) => words2.has(w)).length;
  const wordScore = (intersection * 2) / (words1.size + words2.size);

  const jaro = jaroSimilarity(n1, n2);

  return (wordScore * 0.6 + jaro * 0.4) * 100;
}

// ── Auto-matching algorithm ──────────────────────────────────
export function findMatches(
  bankTransactions: BankTx[],
  systemTransactions: FinancialTransaction[]
): MatchSuggestion[] {
  const suggestions: MatchSuggestion[] = [];
  const usedSystem = new Set<string>();
  const usedBank = new Set<string>();

  const pendingBank = bankTransactions.filter((bt) => bt.status === "pending");
  const pendingSystem = systemTransactions.filter(
    (st) => st.status === "pago" || st.status === "pendente"
  );

  for (const bt of pendingBank) {
    const candidates: MatchSuggestion[] = [];

    for (const st of pendingSystem) {
      if (usedSystem.has(st.id)) continue;

      // Type compatibility
      const bankIsEntry = bt.type === "credit";
      const sysIsEntry = st.type === "receita";
      if (bankIsEntry !== sysIsEntry) continue;

      const amountDiff = Math.abs(bt.amount - Number(st.amount));
      const amountPct = amountDiff / Math.max(bt.amount, Number(st.amount));

      const bankDate = new Date(bt.date).getTime();
      const sysDate = new Date(st.date).getTime();
      const daysDiff = Math.abs(bankDate - sysDate) / (1000 * 60 * 60 * 24);

      let confidence = 0;
      let reason = "";

      // 1. Exact match
      if (amountDiff <= 0.01 && daysDiff <= 3) {
        confidence = 100;
        reason = "Valor e data exatos";
      }
      // 2. Value + description match
      else if (amountDiff <= 0.01 && daysDiff <= 7) {
        const textSim = similarityScore(bt.description, st.description || "");
        if (textSim > 80) {
          confidence = 90;
          reason = `Valor exato + descrição similar (${Math.round(textSim)}%)`;
        } else {
          confidence = 70;
          reason = "Valor exato, data próxima";
        }
      }
      // 3. Partial match
      else if (amountPct < 0.05 && daysDiff <= 7) {
        confidence = 55;
        reason = `Valor próximo (dif ${(amountPct * 100).toFixed(1)}%), data próxima`;
      }

      if (confidence >= 50) {
        candidates.push({
          bankTxId: bt.id,
          systemTxId: st.id,
          confidence,
          reason,
        });
      }
    }

    // Pick best candidate
    candidates.sort((a, b) => b.confidence - a.confidence);
    if (candidates.length > 0) {
      // Add up to 3 suggestions for the user to review
      for (const c of candidates.slice(0, 3)) {
        suggestions.push(c);
      }
      // Auto-reserve best match if confidence is high enough
      if (candidates[0].confidence >= 80) {
        usedSystem.add(candidates[0].systemTxId);
        usedBank.add(bt.id);
      }
    }
  }

  return suggestions;
}

// ── Special detection rules ──────────────────────────────────
export function detectSpecialTransaction(description: string): {
  category?: string;
  shouldIgnore: boolean;
  ignoreReason?: string;
} {
  const upper = description.toUpperCase();

  // Bank fees
  const feeKeywords = ["TARIFA", "TAX ", "TAXA", "ANUIDADE", "IOF", "CPMF"];
  if (feeKeywords.some((k) => upper.includes(k))) {
    return { category: "Taxas Bancárias", shouldIgnore: false };
  }

  // Internal transfers
  const transferKeywords = ["TRANSF ENTRE", "TRANSF MESMA", "APLICACAO", "RESGATE"];
  if (transferKeywords.some((k) => upper.includes(k))) {
    return { shouldIgnore: true, ignoreReason: "Transferência interna" };
  }

  // Reversals
  const reversalKeywords = ["ESTORNO", "CANCELAMENTO", "DEVOLUCAO", "DEVOL"];
  if (reversalKeywords.some((k) => upper.includes(k))) {
    return { category: "Estornos", shouldIgnore: false };
  }

  return { shouldIgnore: false };
}

// ── Detect duplicates (simple index-based for import) ────────
export function findDuplicates(
  newTxs: { date: string; amount: number; description: string }[],
  existingTxs: { date: string; amount: number; description: string }[]
): number[] {
  const dupes: number[] = [];

  newTxs.forEach((tx, idx) => {
    const isDupe = existingTxs.some(
      (ex) =>
        ex.date === tx.date &&
        Math.abs(ex.amount - tx.amount) < 0.01 &&
        similarityScore(ex.description, tx.description) > 85
    );
    if (isDupe) dupes.push(idx);
  });

  return dupes;
}

// ── Robust duplicate detection ───────────────────────────────

export interface DuplicateCheckResult {
  isDuplicate: boolean;
  confidence: number;
  reason: string;
}

export interface DuplicatePair {
  tx1Id: string;
  tx2Id: string;
  tx1Source: "system" | "bank";
  tx2Source: "system" | "bank";
  confidence: number;
  reason: string;
  isReversal: boolean;
}

function daysDiff(d1: string, d2: string): number {
  const t1 = new Date(d1 + "T00:00:00").getTime();
  const t2 = new Date(d2 + "T00:00:00").getTime();
  return Math.abs(t1 - t2) / (1000 * 60 * 60 * 24);
}

const REVERSAL_KEYWORDS = /estorno|cancel|devoluc|devol|refund|chargeback|reversa/i;

/**
 * Check if two transactions are duplicates.
 * Handles 3 scenarios:
 * 1. Exact same transaction imported twice
 * 2. Manual entry + imported entry
 * 3. Reversal that looks like a duplicate (excluded)
 */
export function isDuplicate(
  tx1: { date: string; amount: number; description: string; type?: string },
  tx2: { date: string; amount: number; description: string; type?: string }
): DuplicateCheckResult {
  const desc1 = tx1.description || "";
  const desc2 = tx2.description || "";

  // ── Reversal detection (NOT a duplicate) ──
  // Same absolute amount but opposite sign / one is reversal
  const isReversal =
    REVERSAL_KEYWORDS.test(desc2) || REVERSAL_KEYWORDS.test(desc1);

  if (isReversal && Math.abs(tx1.amount - tx2.amount) < 0.01 && daysDiff(tx1.date, tx2.date) <= 7) {
    return { isDuplicate: false, confidence: 100, reason: "Estorno identificado, não é duplicata" };
  }

  // Different types (receita vs despesa / credit vs debit) → not duplicate
  if (tx1.type && tx2.type && tx1.type !== tx2.type) {
    return { isDuplicate: false, confidence: 0, reason: "" };
  }

  // ── Scenario 1: Exact duplicate ──
  // Same date, same amount, same/very similar description
  if (
    tx1.date === tx2.date &&
    Math.abs(tx1.amount - tx2.amount) < 0.01 &&
    similarityScore(desc1, desc2) > 90
  ) {
    return { isDuplicate: true, confidence: 100, reason: "Data, valor e descrição idênticos" };
  }

  // Same date, same amount, different description (cross-source)
  if (
    tx1.date === tx2.date &&
    Math.abs(tx1.amount - tx2.amount) < 0.01
  ) {
    return { isDuplicate: true, confidence: 85, reason: "Mesma data e valor, descrição diferente" };
  }

  // ── Scenario 2: Near duplicate (±1 day) ──
  if (
    daysDiff(tx1.date, tx2.date) <= 1 &&
    Math.abs(tx1.amount - tx2.amount) < 0.01
  ) {
    const textSim = similarityScore(desc1, desc2);
    if (textSim > 80) {
      return { isDuplicate: true, confidence: 90, reason: `Datas próximas, valor igual, descrição similar (${Math.round(textSim)}%)` };
    }
    return { isDuplicate: true, confidence: 75, reason: "Datas próximas (±1 dia), valor igual" };
  }

  // ── Scenario 3: Wider window (±3 days) with high text similarity ──
  if (
    daysDiff(tx1.date, tx2.date) <= 3 &&
    Math.abs(tx1.amount - tx2.amount) < 0.01 &&
    similarityScore(desc1, desc2) > 85
  ) {
    return { isDuplicate: true, confidence: 70, reason: "Datas próximas (±3 dias), valor e descrição similares" };
  }

  return { isDuplicate: false, confidence: 0, reason: "" };
}

/**
 * Cross-source duplicate detection:
 * Compares bank transactions against system transactions AND
 * bank transactions against each other.
 */
export function detectAllDuplicates(
  bankTxs: { id: string; date: string; amount: number; description: string; type: string }[],
  systemTxs: { id: string; date: string; amount: number; description: string; type: string }[]
): DuplicatePair[] {
  const pairs: DuplicatePair[] = [];
  const seen = new Set<string>();

  const makeKey = (a: string, b: string) => [a, b].sort().join(":");

  // Bank vs Bank (same import or different imports)
  for (let i = 0; i < bankTxs.length; i++) {
    for (let j = i + 1; j < bankTxs.length; j++) {
      const key = makeKey(bankTxs[i].id, bankTxs[j].id);
      if (seen.has(key)) continue;

      const result = isDuplicate(bankTxs[i], bankTxs[j]);
      if (result.isDuplicate && result.confidence >= 70) {
        seen.add(key);
        pairs.push({
          tx1Id: bankTxs[i].id,
          tx2Id: bankTxs[j].id,
          tx1Source: "bank",
          tx2Source: "bank",
          confidence: result.confidence,
          reason: result.reason,
          isReversal: false,
        });
      }
    }
  }

  // Bank vs System (manual entry imported again)
  for (const bt of bankTxs) {
    for (const st of systemTxs) {
      const key = makeKey(bt.id, st.id);
      if (seen.has(key)) continue;

      // Normalize types for comparison
      const btType = bt.type === "credit" ? "receita" : "despesa";
      const result = isDuplicate(
        { ...bt, type: btType },
        { ...st, type: st.type }
      );

      if (result.isDuplicate && result.confidence >= 70) {
        seen.add(key);
        pairs.push({
          tx1Id: bt.id,
          tx2Id: st.id,
          tx1Source: "bank",
          tx2Source: "system",
          confidence: result.confidence,
          reason: result.reason,
          isReversal: false,
        });
      }

      // Check for reversals (informational)
      if (!result.isDuplicate && result.reason.includes("Estorno")) {
        seen.add(key);
        pairs.push({
          tx1Id: bt.id,
          tx2Id: st.id,
          tx1Source: "bank",
          tx2Source: "system",
          confidence: result.confidence,
          reason: result.reason,
          isReversal: true,
        });
      }
    }
  }

  return pairs.sort((a, b) => b.confidence - a.confidence);
}
