import { supabase } from "@/integrations/supabase/client";

/**
 * Retorna os headers de autenticacao Supabase (Bearer token) para requests
 * ao servidor Express. Use em combinacao com "Content-Type": "application/json".
 *
 * Ex:
 *   headers: { "Content-Type": "application/json", ...(await getAuthHeaders()) }
 */
export async function getAuthHeaders(): Promise<Record<string, string>> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) return {};
  return { Authorization: `Bearer ${token}` };
}
