-- ============================================================
-- Security Hardening Migration
-- Fixes: permissive storage policies, SECURITY DEFINER auth,
--        whatsapp-media bucket creation
-- ============================================================

-- 1. Drop overly permissive storage policies that allow cross-clinic access
--    (from migration 20260212114600)
--    The clinic-scoped policies from 20260212120949 remain active.

DROP POLICY IF EXISTS "Authenticated users can upload patient files" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can view patient files" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can delete patient files" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can upload prescriptions" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can view prescriptions" ON storage.objects;

-- 2. Add clinic-scoped policies for prescriptions bucket
--    (original migration only had permissive policies for prescriptions)

CREATE POLICY "Clinic users can view prescriptions"
ON storage.objects FOR SELECT
TO authenticated
USING (
  bucket_id = 'prescriptions'
  AND (storage.foldername(name))[1] = public.get_user_clinic_id(auth.uid())::text
);

CREATE POLICY "Clinic users can upload prescriptions"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'prescriptions'
  AND (storage.foldername(name))[1] = public.get_user_clinic_id(auth.uid())::text
);

CREATE POLICY "Clinic users can delete prescriptions"
ON storage.objects FOR DELETE
TO authenticated
USING (
  bucket_id = 'prescriptions'
  AND (storage.foldername(name))[1] = public.get_user_clinic_id(auth.uid())::text
);

-- 3. Create whatsapp-media bucket with clinic-scoped policies
--    (referenced in webhook-receiver.js but never created)

INSERT INTO storage.buckets (id, name, public)
VALUES ('whatsapp-media', 'whatsapp-media', false)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Clinic users can view whatsapp media"
ON storage.objects FOR SELECT
TO authenticated
USING (
  bucket_id = 'whatsapp-media'
  AND (storage.foldername(name))[1] = public.get_user_clinic_id(auth.uid())::text
);

CREATE POLICY "Clinic users can upload whatsapp media"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'whatsapp-media'
  AND (storage.foldername(name))[1] = public.get_user_clinic_id(auth.uid())::text
);

-- 4. Fix SECURITY DEFINER function: mark_messages_as_read
--    Add authorization check: user must belong to same clinic as the lead

CREATE OR REPLACE FUNCTION public.mark_messages_as_read(p_lead_id UUID)
RETURNS void AS $$
DECLARE
  v_clinic_id uuid;
BEGIN
  -- Get the lead's clinic_id
  SELECT clinic_id INTO v_clinic_id FROM public.leads WHERE id = p_lead_id;

  -- Verify the calling user belongs to the same clinic
  IF v_clinic_id IS NULL OR v_clinic_id != public.get_user_clinic_id(auth.uid()) THEN
    RAISE EXCEPTION 'Unauthorized: lead does not belong to your clinic';
  END IF;

  UPDATE public.lead_messages
  SET status = 'read'
  WHERE lead_id = p_lead_id AND direction = 'inbound' AND status != 'read';

  UPDATE public.leads
  SET unread_messages = 0
  WHERE id = p_lead_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- 5. Fix SECURITY DEFINER function: rename_pipeline_stage
--    Add authorization check: user must belong to same clinic as the stage

CREATE OR REPLACE FUNCTION public.rename_pipeline_stage(
  p_stage_id UUID,
  p_new_name TEXT,
  p_new_color TEXT DEFAULT NULL
)
RETURNS void AS $$
DECLARE
  v_old_name TEXT;
  v_clinic_id UUID;
BEGIN
  -- Get current stage info
  SELECT name, clinic_id INTO v_old_name, v_clinic_id
  FROM pipeline_stages WHERE id = p_stage_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Stage not found';
  END IF;

  -- Verify the calling user belongs to the same clinic
  IF v_clinic_id != public.get_user_clinic_id(auth.uid()) THEN
    RAISE EXCEPTION 'Unauthorized: stage does not belong to your clinic';
  END IF;

  -- Update stage
  UPDATE pipeline_stages
  SET name = p_new_name,
      color = COALESCE(p_new_color, color)
  WHERE id = p_stage_id;

  -- Update leads referencing the old stage name
  UPDATE leads
  SET stage = p_new_name
  WHERE clinic_id = v_clinic_id AND stage = v_old_name;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;
