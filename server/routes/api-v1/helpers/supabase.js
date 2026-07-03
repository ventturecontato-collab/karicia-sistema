const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || "";
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_KEY || process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_PUBLISHABLE_KEY || "";

export async function sbFetch(path, method = "GET", body) {
  const headers = {
    apikey: SUPABASE_KEY,
    Authorization: `Bearer ${SUPABASE_KEY}`,
    "Content-Type": "application/json",
  };
  if (method === "POST") headers.Prefer = "return=representation";
  if (method === "PATCH") headers.Prefer = "return=representation";

  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  if (!res.ok) {
    const text = await res.text();
    const err = new Error(`Supabase ${method} ${path}: ${res.status}`);
    err.status = res.status;
    err.detail = text;
    throw err;
  }

  if (res.status === 204) return null;
  return res.json();
}

export async function sbFetchWithCount(path) {
  const headers = {
    apikey: SUPABASE_KEY,
    Authorization: `Bearer ${SUPABASE_KEY}`,
    "Content-Type": "application/json",
    Prefer: "count=exact",
  };

  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, { method: "GET", headers });

  if (!res.ok) {
    const text = await res.text();
    const err = new Error(`Supabase GET ${path}: ${res.status}`);
    err.status = res.status;
    err.detail = text;
    throw err;
  }

  const range = res.headers.get("content-range") || "*/0";
  const total = parseInt(range.split("/")[1] || "0", 10);
  const data = await res.json();
  return { data, total };
}
