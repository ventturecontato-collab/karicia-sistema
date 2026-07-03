/**
 * Monta um link wa.me a partir de um telefone BR, normalizando o número.
 * - Remove tudo que não é dígito.
 * - 10/11 dígitos (DDD + número, sem país) → prefixa 55.
 * - 12/13 dígitos começando com 55 → usa como está.
 * Retorna null se não houver dígitos suficientes para um número válido.
 */
export function waMeUrl(phone: string | null | undefined, text?: string): string | null {
  if (!phone) return null;
  let digits = phone.replace(/\D/g, "");
  if (digits.length < 10) return null;
  if (!digits.startsWith("55") || digits.length < 12) {
    digits = `55${digits}`;
  }
  const base = `https://wa.me/${digits}`;
  return text ? `${base}?text=${encodeURIComponent(text)}` : base;
}
