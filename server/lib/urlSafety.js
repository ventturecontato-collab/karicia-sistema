/**
 * Guarda contra SSRF: valida que uma URL aponta para um host publico https,
 * bloqueando localhost, IPs privados (RFC1918) e link-local (cloud metadata
 * em 169.254.169.254). Usar SEMPRE antes de fazer fetch() de URL que vem do
 * cliente, do banco, ou de qualquer fonte nao confiavel.
 *
 * Bloqueia:
 * - Protocolo != https (http, file:, gopher:, etc)
 * - localhost / 127.0.0.1 / 0.0.0.0 / ::1
 * - 10.0.0.0/8, 192.168.0.0/16, 172.16.0.0/12 (RFC1918)
 * - 169.254.0.0/16 (link-local — AWS/GCP/Azure metadata endpoint)
 */
export function isUrlSafe(urlStr) {
  try {
    const parsed = new URL(urlStr);
    if (parsed.protocol !== "https:") return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === "localhost" ||
      host === "127.0.0.1" ||
      host === "0.0.0.0" ||
      host === "::1" ||
      host === "[::1]" ||
      host.endsWith(".localhost") ||
      host.endsWith(".internal") ||
      host.startsWith("10.") ||
      host.startsWith("192.168.") ||
      host.includes("169.254") ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
      /^127\./.test(host) ||
      // IPv6 unique-local / link-local
      host.startsWith("fc") ||
      host.startsWith("fd") ||
      host.startsWith("fe80")
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}
