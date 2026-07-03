import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import type { Clinic } from "@/types/clinic";

export function useAccessibleClinics() {
  const { user } = useAuth();

  const { data: clinics = [], isLoading } = useQuery({
    queryKey: ["accessible-clinics", user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("clinics")
        .select("*")
        .order("name");

      if (error) throw error;
      return (data || []) as Clinic[];
    },
    enabled: !!user,
  });

  return { clinics, isLoading };
}
