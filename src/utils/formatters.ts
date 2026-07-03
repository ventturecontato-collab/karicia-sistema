export const formatCPF = (value: string): string => {
  const digits = value.replace(/\D/g, "").slice(0, 11);
  if (digits.length <= 3) return digits;
  if (digits.length <= 6) return `${digits.slice(0, 3)}.${digits.slice(3)}`;
  if (digits.length <= 9) return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6)}`;
  return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9)}`;
};

export const formatCNPJ = (value: string): string => {
  const d = value.replace(/\D/g, "").slice(0, 14);
  if (d.length <= 2) return d;
  if (d.length <= 5) return `${d.slice(0, 2)}.${d.slice(2)}`;
  if (d.length <= 8) return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5)}`;
  if (d.length <= 12) return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8)}`;
  return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12)}`;
};

export const formatPhone = (value: string): string => {
  const digits = value.replace(/\D/g, "").slice(0, 11);
  if (digits.length <= 2) return digits.length ? `(${digits}` : "";
  if (digits.length <= 7) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
};

export const formatCEP = (value: string): string => {
  const digits = value.replace(/\D/g, "").slice(0, 8);
  if (digits.length <= 5) return digits;
  return `${digits.slice(0, 5)}-${digits.slice(5)}`;
};

export const unformat = (value: string): string => value.replace(/\D/g, "");

export const formatDate = (date: string | null): string => {
  if (!date) return "—";
  const d = new Date(date);
  if (isNaN(d.getTime())) return "---";
  return d.toLocaleDateString("pt-BR");
};

export const calculateAge = (birthDate: string | null): number | null => {
  if (!birthDate) return null;
  const birth = new Date(birthDate);
  if (isNaN(birth.getTime())) return null;
  const today = new Date();
  if (birth > today) return null;
  let age = today.getFullYear() - birth.getFullYear();
  const m = today.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) age--;
  return age;
};

export const getInitials = (name: string): string => {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
  return (parts[0].charAt(0) + parts[parts.length - 1].charAt(0)).toUpperCase();
};

export const getAvatarColor = (name: string): string => {
  const colors = [
    "bg-primary", "bg-chart-2", "bg-chart-3", "bg-chart-4", "bg-destructive",
  ];
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
  return colors[Math.abs(hash) % colors.length];
};

const CURRENCY_LOCALE: Record<string, string> = {
  BRL: "pt-BR",
  USD: "en-US",
  EUR: "pt-PT",
};

export const SUPPORTED_CURRENCIES = [
  { code: "BRL", label: "Real (R$)" },
  { code: "USD", label: "Dólar (US$)" },
  { code: "EUR", label: "Euro (€)" },
] as const;

// Moeda "ativa" da clínica (Preferências). Sincronizada no load pelo AppLayout
// via setActiveCurrency — mantém formatCurrency(value) intacto em todos os usos.
let activeCurrency = "BRL";

export const setActiveCurrency = (currency?: string | null): void => {
  if (currency && CURRENCY_LOCALE[currency]) activeCurrency = currency;
};

export const getActiveCurrency = (): string => activeCurrency;

export const formatCurrency = (value: number, currency: string = activeCurrency): string => {
  return new Intl.NumberFormat(CURRENCY_LOCALE[currency] ?? "pt-BR", {
    style: "currency",
    currency: currency || "BRL",
  }).format(value);
};

export const formatCurrencyInput = (value: string): string => {
  const digits = value.replace(/\D/g, "");
  if (!digits) return "";
  const num = parseInt(digits, 10) / 100;
  return num.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

export const parseCurrencyInput = (value: string): number => {
  const digits = value.replace(/\D/g, "");
  if (!digits) return 0;
  return parseInt(digits, 10) / 100;
};

/**
 * Normaliza um número de telefone brasileiro para o formato internacional (5511999999999).
 * Aceita formatos variados: (34) 99999-9999, 34999999999, 5534999999999, +55 34 99999-9999, etc.
 */
export const normalizeBrazilianPhone = (
  input: string
): { normalized: string | null; error: string | null; needsDDD: boolean } => {
  const digits = input.replace(/\D/g, "");

  if (!digits) return { normalized: null, error: "Número vazio", needsDDD: false };

  // Already has country code 55 + DDD + number (12-13 digits)
  if (digits.length === 13 && digits.startsWith("55")) {
    return { normalized: digits, error: null, needsDDD: false };
  }
  if (digits.length === 12 && digits.startsWith("55")) {
    // Landline (8 digits) or missing the 9 — add 9 after DDD
    const ddd = digits.slice(2, 4);
    const number = digits.slice(4);
    if (number.length === 8 && !number.startsWith("9")) {
      // Landline — keep as is
      return { normalized: digits, error: null, needsDDD: false };
    }
    // Mobile missing 9 digit
    return { normalized: `55${ddd}9${number}`, error: null, needsDDD: false };
  }

  // DDD + number (10-11 digits, no country code)
  if (digits.length === 11) {
    // 11 digits = DDD (2) + mobile (9)
    return { normalized: `55${digits}`, error: null, needsDDD: false };
  }
  if (digits.length === 10) {
    // 10 digits = DDD (2) + landline (8) or mobile missing 9
    const ddd = digits.slice(0, 2);
    const number = digits.slice(2);
    if (number.startsWith("9") || number.startsWith("8") || number.startsWith("7")) {
      // Likely mobile missing 9
      return { normalized: `55${ddd}9${number}`, error: null, needsDDD: false };
    }
    // Landline
    return { normalized: `55${digits}`, error: null, needsDDD: false };
  }

  // Only the number without DDD (8-9 digits)
  if (digits.length === 9 && digits.startsWith("9")) {
    return { normalized: null, error: null, needsDDD: true };
  }
  if (digits.length === 8) {
    return { normalized: null, error: null, needsDDD: true };
  }

  // Too short or too long
  if (digits.length < 8) {
    return { normalized: null, error: "Número muito curto", needsDDD: false };
  }
  if (digits.length > 13) {
    return { normalized: null, error: "Número muito longo", needsDDD: false };
  }

  return { normalized: null, error: "Formato não reconhecido", needsDDD: false };
};

/**
 * Completa um número com DDD quando o usuário informa separadamente.
 */
export const completePhoneWithDDD = (ddd: string, number: string): string | null => {
  const dddDigits = ddd.replace(/\D/g, "");
  const numDigits = number.replace(/\D/g, "");
  if (dddDigits.length !== 2) return null;
  if (numDigits.length === 9) return `55${dddDigits}${numDigits}`;
  if (numDigits.length === 8) return `55${dddDigits}9${numDigits}`;
  return null;
};

/**
 * Formata um número normalizado (5534999999999) para exibição: +55 (34) 99999-9999
 */
export const formatPhoneDisplay = (phone: string | null | undefined): string => {
  if (!phone) return "—";
  const digits = phone.replace(/\D/g, "");

  // Full international format: 55 + DDD + number
  if (digits.length === 13 && digits.startsWith("55")) {
    const ddd = digits.slice(2, 4);
    const part1 = digits.slice(4, 9);
    const part2 = digits.slice(9);
    return `+55 (${ddd}) ${part1}-${part2}`;
  }
  if (digits.length === 12 && digits.startsWith("55")) {
    const ddd = digits.slice(2, 4);
    const part1 = digits.slice(4, 8);
    const part2 = digits.slice(8);
    return `+55 (${ddd}) ${part1}-${part2}`;
  }

  // DDD + number (no country code)
  if (digits.length === 11) {
    const ddd = digits.slice(0, 2);
    const part1 = digits.slice(2, 7);
    const part2 = digits.slice(7);
    return `(${ddd}) ${part1}-${part2}`;
  }
  if (digits.length === 10) {
    const ddd = digits.slice(0, 2);
    const part1 = digits.slice(2, 6);
    const part2 = digits.slice(6);
    return `(${ddd}) ${part1}-${part2}`;
  }

  // Fallback
  return phone;
};
