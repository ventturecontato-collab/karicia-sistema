-- =============================================================================
-- FIX: Allow users to always read their own profile row.
--
-- The existing policy "Users can view profiles in clinic" uses:
--   clinic_id = get_user_clinic_id(auth.uid())
-- which evaluates to NULL = NULL → FALSE for users without a clinic,
-- blocking them from reading their own profile and causing infinite loading.
--
-- This adds a permissive policy so users can always read their own row.
-- =============================================================================

CREATE POLICY "Users can view own profile"
  ON public.profiles
  FOR SELECT
  USING (user_id = auth.uid());
