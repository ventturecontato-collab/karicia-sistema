import React, { createContext, useContext, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { User, Session } from "@supabase/supabase-js";
import type { Profile, AppRole } from "@/types/clinic";

interface AuthContextType {
  user: User | null;
  session: Session | null;
  profile: Profile | null;
  roles: AppRole[];
  clinicId: string | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<{ error: Error | null }>;
  signUp: (email: string, password: string, fullName: string, clinicName: string, phone?: string, cnpj?: string) => Promise<{ error: Error | null }>;
  signOut: () => Promise<void>;
  hasRole: (role: AppRole) => boolean;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const defaultAuthContext: AuthContextType = {
  user: null,
  session: null,
  profile: null,
  roles: [],
  clinicId: null,
  loading: true,
  signIn: async () => ({ error: new Error("AuthProvider not mounted") }),
  signUp: async () => ({ error: new Error("AuthProvider not mounted") }),
  signOut: async () => {},
  hasRole: () => false,
  refreshProfile: async () => {},
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  return ctx ?? defaultAuthContext;
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [roles, setRoles] = useState<AppRole[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchProfile = async (userId: string) => {
    const { data, error } = await supabase
      .from("profiles")
      .select("*")
      .eq("user_id", userId)
      .maybeSingle();
    if (error) console.error("Failed to fetch profile:", error.message);
    setProfile(data as Profile | null);
  };

  const fetchRoles = async (userId: string) => {
    const { data, error } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", userId);
    if (error) console.error("Failed to fetch roles:", error.message);
    setRoles((data || []).map((r: { role: string }) => r.role as AppRole));
  };

  // Auth state listener — synchronous only (Supabase v2+ best practice)
  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        setSession(session);
        setUser(session?.user ?? null);
        if (!session?.user) {
          setProfile(null);
          setRoles([]);
          setLoading(false);
        }
      }
    );
    return () => subscription.unsubscribe();
  }, []);

  // Hydrate profile/roles when user changes (separate effect to avoid race conditions).
  // Timeout de 8s evita que a UI fique travada em "loading" se o Supabase ficar lento.
  useEffect(() => {
    if (!user) return;
    let cancelled = false;

    const hydrate = async () => {
      const timeout = new Promise<void>((_, reject) =>
        setTimeout(() => reject(new Error("HYDRATE_TIMEOUT")), 8000)
      );
      try {
        await Promise.race([
          Promise.all([fetchProfile(user.id), fetchRoles(user.id)]),
          timeout,
        ]);
      } catch (err) {
        console.error("Failed to hydrate auth:", err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    hydrate();

    return () => { cancelled = true; };
  }, [user?.id]);

  const signIn = async (email: string, password: string) => {
    // Timeout de 10s. signInWithPassword nao aceita AbortSignal no supabase-js v2;
    // o fetch interno continua em background, mas o UX nao fica pendurado 30-90s
    // esperando TCP timeout do SO em redes que bloqueiam *.supabase.co.
    const timeout = new Promise<{ error: Error }>((resolve) =>
      setTimeout(() => resolve({ error: new Error("NETWORK_TIMEOUT") }), 10_000)
    );
    const attempt = supabase.auth
      .signInWithPassword({ email, password })
      .then(({ error }) => ({ error: error as Error | null }))
      .catch((err: Error) => ({ error: err }));
    return Promise.race([attempt, timeout]);
  };

  const signUp = async (email: string, password: string, fullName: string, clinicName: string, phone?: string, cnpj?: string) => {
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: window.location.origin,
        data: { full_name: fullName, clinic_name: clinicName, phone: phone || null, cnpj: cnpj || null },
      },
    });

    if (!error) {
      // Fire-and-forget: notify Ventture team about new signup
      supabase.functions.invoke("notify-new-signup", {
        body: { fullName, clinicName, email, phone, cnpj },
      }).catch(() => {});
    }

    return { error: error as Error | null };
  };

  const signOut = async () => {
    await supabase.auth.signOut();
  };

  const hasRole = (role: AppRole) => roles.includes(role);

  const refreshProfile = async () => {
    if (user) {
      await fetchProfile(user.id);
      await fetchRoles(user.id);
    }
  };

  const clinicId = profile?.active_clinic_id ?? profile?.clinic_id ?? null;

  return (
    <AuthContext.Provider value={{ user, session, profile, roles, clinicId, loading, signIn, signUp, signOut, hasRole, refreshProfile }}>
      {children}
    </AuthContext.Provider>
  );
};
