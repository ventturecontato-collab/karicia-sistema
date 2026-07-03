import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";

export interface SubscriptionPlan {
  id: string;
  name: string;
  slug: string;
  price_monthly: number;
  features: Record<string, boolean>;
  max_patients: number | null;
  max_users: number | null;
  is_active: boolean;
  created_at: string;
}

export type SubscriptionStatus =
  | "pending_payment"
  | "trialing"
  | "active"
  | "past_due"
  | "canceled"
  | "expired";

export interface Subscription {
  id: string;
  clinic_id: string;
  plan_id: string | null;
  status: SubscriptionStatus;
  asaas_customer_id: string | null;
  asaas_subscription_id: string | null;
  current_period_start: string | null;
  current_period_end: string | null;
  trial_ends_at: string | null;
  canceled_at: string | null;
  created_at: string;
  updated_at: string;
  plan: SubscriptionPlan | null;
}

const API_BASE = "/api/billing";

async function fetchApi<T>(path: string, token?: string, options?: RequestInit): Promise<T> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Request failed");
  return data.data;
}

/** List available plans (public, no auth needed) */
export function useSubscriptionPlans() {
  return useQuery<SubscriptionPlan[]>({
    queryKey: ["subscription-plans"],
    queryFn: () => fetchApi("/plans"),
    staleTime: 30 * 60 * 1000, // Plans rarely change
  });
}

/** Get current clinic's subscription */
export function useSubscription() {
  const { session } = useAuth();
  return useQuery<Subscription | null>({
    queryKey: ["subscription"],
    queryFn: () => fetchApi("/subscription", session?.access_token),
    enabled: !!session?.access_token,
    staleTime: 5 * 60 * 1000,
  });
}
