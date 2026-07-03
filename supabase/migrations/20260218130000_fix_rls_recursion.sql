-- =============================================================================
-- FIX: RLS infinite recursion on user_clinic_assignments and clinics
--
-- Problem: The original RLS policies on user_clinic_assignments used inline
-- subqueries that SELECT FROM user_clinic_assignments (self-referencing).
-- PostgreSQL evaluates RLS policies on each query, so the subquery triggers
-- the same RLS policies again → infinite recursion → 500 error.
--
-- The clinics policy also referenced user_clinic_assignments (which has
-- self-referencing RLS), causing a cascading failure.
--
-- Fix: Replace all inline subqueries with existing SECURITY DEFINER functions
-- that bypass RLS (they run as the function owner, not the calling user).
-- =============================================================================

-- 1. Fix user_clinic_assignments policies
-- Drop the self-referencing policies
DROP POLICY IF EXISTS "Corporate admins can view group assignments" ON public.user_clinic_assignments;
DROP POLICY IF EXISTS "Corporate admins can manage assignments" ON public.user_clinic_assignments;

-- Recreate using SECURITY DEFINER functions (no self-reference)
CREATE POLICY "Corporate admins can view group assignments"
  ON public.user_clinic_assignments FOR SELECT
  USING (
    -- Use SECURITY DEFINER function instead of inline subquery
    corporate_group_id = public.get_user_corporate_group_id(auth.uid())
    OR clinic_id = ANY(public.get_user_clinic_ids(auth.uid()))
  );

CREATE POLICY "Corporate admins can manage assignments"
  ON public.user_clinic_assignments
  FOR INSERT
  WITH CHECK (
    public.is_corporate_user(auth.uid())
  );

CREATE POLICY "Corporate admins can update assignments"
  ON public.user_clinic_assignments
  FOR UPDATE
  USING (
    public.is_corporate_user(auth.uid())
  );

CREATE POLICY "Corporate admins can delete assignments"
  ON public.user_clinic_assignments
  FOR DELETE
  USING (
    public.is_corporate_user(auth.uid())
  );

-- 2. Fix clinics policy (was referencing user_clinic_assignments with self-referencing RLS)
DROP POLICY IF EXISTS "Users can view accessible clinics" ON public.clinics;

CREATE POLICY "Users can view accessible clinics" ON public.clinics
  FOR SELECT USING (
    -- Use SECURITY DEFINER function that returns all accessible clinic IDs
    id = ANY(public.get_user_clinic_ids(auth.uid()))
  );

-- 3. Fix corporate_groups policies (also had inline subqueries)
DROP POLICY IF EXISTS "Users can view their corporate group" ON public.corporate_groups;
DROP POLICY IF EXISTS "Admin corporativo can manage corporate group" ON public.corporate_groups;

CREATE POLICY "Users can view their corporate group"
  ON public.corporate_groups FOR SELECT
  USING (
    id = public.get_user_corporate_group_id(auth.uid())
  );

CREATE POLICY "Admin corporativo can manage corporate group"
  ON public.corporate_groups
  FOR UPDATE
  USING (
    public.is_corporate_user(auth.uid())
    AND id = public.get_user_corporate_group_id(auth.uid())
  );
