-- =============================================================================
-- MIGRATION: Auto-create subscription on signup
-- Modifies handle_new_user() to create a subscription with 'pending_payment'
-- status after creating the clinic. Existing behavior is preserved.
-- =============================================================================

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_clinic_name TEXT;
  v_clinic_id   UUID;
  v_full_name   TEXT;
  v_phone       TEXT;
  v_cnpj        TEXT;
BEGIN
  v_full_name   := COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.email);
  v_clinic_name := NEW.raw_user_meta_data->>'clinic_name';
  v_phone       := NEW.raw_user_meta_data->>'phone';
  v_cnpj        := NEW.raw_user_meta_data->>'cnpj';

  IF v_clinic_name IS NOT NULL AND v_clinic_name <> '' THEN
    -- === Self-service signup: create clinic + admin user ===

    -- 1. Create the clinic (fires existing AFTER INSERT triggers:
    --    seed_default_pipeline_stages, trigger_seed_default_categories, seed_notification_templates)
    INSERT INTO public.clinics (name, email, phone, cnpj, status)
    VALUES (v_clinic_name, NEW.email, v_phone, v_cnpj, 'ativa')
    RETURNING id INTO v_clinic_id;

    -- 2. Seed dental procedures catalog (not auto-triggered)
    PERFORM public.seed_dental_procedures(v_clinic_id);

    -- 3. Create profile linked to the new clinic
    INSERT INTO public.profiles (user_id, email, full_name, clinic_id, active_clinic_id)
    VALUES (NEW.id, NEW.email, v_full_name, v_clinic_id, v_clinic_id);

    -- 4. Legacy role
    INSERT INTO public.user_roles (user_id, role)
    VALUES (NEW.id, 'gestao');

    -- 5. Multi-clinic assignment (new model)
    INSERT INTO public.user_clinic_assignments (user_id, clinic_id, role, is_primary)
    VALUES (NEW.id, v_clinic_id, 'gestao', true);

    -- 6. Create subscription with pending_payment status
    --    Access is only granted after payment is confirmed via webhook
    INSERT INTO public.subscriptions (clinic_id, status)
    VALUES (v_clinic_id, 'pending_payment');

  ELSE
    -- === Legacy/invited user flow: no clinic created ===
    INSERT INTO public.profiles (user_id, email, full_name)
    VALUES (NEW.id, NEW.email, v_full_name);

    INSERT INTO public.user_roles (user_id, role)
    VALUES (NEW.id, 'usuario');
  END IF;

  RETURN NEW;
END;
$$;
