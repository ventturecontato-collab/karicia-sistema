import { supabase } from "@/integrations/supabase/client";

const STORAGE_URL_RE =
  /\/storage\/v1\/object\/(?:public|sign|authenticated)\/whatsapp-media\/(.+?)(?:\?.*)?$/;

/**
 * Extrai o path interno do bucket "whatsapp-media" a partir de uma URL completa
 * do Supabase Storage. Retorna null se a URL nao for do bucket (ex: URL externa
 * da uazapi ou similar).
 */
export function extractStoragePath(url: string): string | null {
  const m = url.match(STORAGE_URL_RE);
  return m ? m[1] : null;
}

/**
 * Converte uma URL de midia em URL assinada (signed URL com TTL).
 *
 * - URLs de `whatsapp-media` (publicas ou assinadas antigas) sao regeneradas
 *   como signed URLs validas — compat com mensagens antigas apos o bucket
 *   virar privado.
 * - URLs externas (uazapi, cdn, http normal) sao retornadas intactas.
 * - null/undefined vira null.
 */
export async function resolveStorageUrl(
  url: string | null | undefined,
  expiresInSeconds: number = 60 * 60 * 24,
): Promise<string | null> {
  if (!url) return null;
  const path = extractStoragePath(url);
  if (!path) return url; // URL externa, nao e nosso bucket
  try {
    const { data, error } = await supabase.storage
      .from("whatsapp-media")
      .createSignedUrl(path, expiresInSeconds);
    if (error || !data?.signedUrl) return url;
    return data.signedUrl;
  } catch {
    return url;
  }
}
