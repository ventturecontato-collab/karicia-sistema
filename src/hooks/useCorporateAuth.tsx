import React, { createContext, useContext, useState, useCallback, useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import type {
  CorporateGroup,
  UserClinicAssignment,
  Clinic,
  AppRole,
  CorporateRole,
} from "@/types/clinic";

interface CorporateContextType {
  corporateGroup: CorporateGroup | null;
  accessibleClinics: Clinic[];
  activeClinic: Clinic | null;
  assignments: UserClinicAssignment[];
  isAllClinicsView: boolean;
  isCorporateUser: boolean;
  switchClinic: (clinicId: string) => Promise<void>;
  setAllClinicsView: (enabled: boolean) => void;
  activeClinicRoles: AppRole[];
  loading: boolean;
}

const CorporateContext = createContext<CorporateContextType>({
  corporateGroup: null,
  accessibleClinics: [],
  activeClinic: null,
  assignments: [],
  isAllClinicsView: false,
  isCorporateUser: false,
  switchClinic: async () => {},
  setAllClinicsView: () => {},
  activeClinicRoles: [],
  loading: true,
});

const CORPORATE_ROLES: CorporateRole[] = ["admin_corporativo", "diretor"];

export function CorporateProvider({ children }: { children: React.ReactNode }) {
  const { user, clinicId, refreshProfile } = useAuth();
  const queryClient = useQueryClient();
  const [isAllClinicsView, setIsAllClinicsView] = useState(false);

  const {
    data: assignments = [],
    isLoading: assignmentsLoading,
  } = useQuery({
    queryKey: ["user_clinic_assignments", user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("user_clinic_assignments")
        .select("*")
        .eq("user_id", user!.id)
        .order("is_primary", { ascending: false });

      if (error) throw error;
      return (data ?? []) as UserClinicAssignment[];
    },
    enabled: !!user,
  });

  const isCorporateUser = useMemo(
    () =>
      assignments.some(
        (a) =>
          CORPORATE_ROLES.includes(a.role as CorporateRole) &&
          a.corporate_group_id != null
      ),
    [assignments]
  );

  const corporateGroupId = useMemo(
    () =>
      assignments.find(
        (a) =>
          CORPORATE_ROLES.includes(a.role as CorporateRole) &&
          a.corporate_group_id != null
      )?.corporate_group_id ?? null,
    [assignments]
  );

  const {
    data: corporateGroup = null,
    isLoading: groupLoading,
  } = useQuery({
    queryKey: ["corporate_group", corporateGroupId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("corporate_groups")
        .select("*")
        .eq("id", corporateGroupId!)
        .single();

      if (error) throw error;
      return data as CorporateGroup;
    },
    enabled: isCorporateUser && !!corporateGroupId,
  });

  const {
    data: accessibleClinics = [],
    isLoading: clinicsLoading,
  } = useQuery({
    queryKey: ["accessible_clinics", user?.id],
    queryFn: async () => {
      const { data, error } = await supabase.from("clinics").select("*");

      if (error) throw error;
      return (data ?? []) as Clinic[];
    },
    enabled: !!user,
  });

  const activeClinic = useMemo(
    () => accessibleClinics.find((c) => c.id === clinicId) ?? null,
    [accessibleClinics, clinicId]
  );

  const activeClinicRoles = useMemo<AppRole[]>(
    () =>
      activeClinic
        ? assignments
            .filter((a) => a.clinic_id === activeClinic.id)
            .map((a) => a.role as AppRole)
        : [],
    [assignments, activeClinic]
  );

  const switchClinic = useCallback(
    async (targetClinicId: string) => {
      await supabase.rpc("set_active_clinic", { _clinic_id: targetClinicId });
      await refreshProfile();
      await queryClient.invalidateQueries();
      setIsAllClinicsView(false);
    },
    [refreshProfile, queryClient]
  );

  const handleSetAllClinicsView = useCallback(
    (enabled: boolean) => {
      if (enabled) {
        setIsAllClinicsView(true);
      } else {
        setIsAllClinicsView(false);
      }
    },
    []
  );

  const loading = assignmentsLoading || clinicsLoading || (isCorporateUser && groupLoading);

  const value = useMemo<CorporateContextType>(
    () => ({
      corporateGroup,
      accessibleClinics,
      activeClinic,
      assignments,
      isAllClinicsView,
      isCorporateUser,
      switchClinic,
      setAllClinicsView: handleSetAllClinicsView,
      activeClinicRoles,
      loading,
    }),
    [
      corporateGroup,
      accessibleClinics,
      activeClinic,
      assignments,
      isAllClinicsView,
      isCorporateUser,
      switchClinic,
      handleSetAllClinicsView,
      activeClinicRoles,
      loading,
    ]
  );

  return (
    <CorporateContext.Provider value={value}>
      {children}
    </CorporateContext.Provider>
  );
}

export function useCorporate(): CorporateContextType {
  return useContext(CorporateContext);
}
