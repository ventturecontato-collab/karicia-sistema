-- =============================================================================
-- MIGRATION: RPCs de Contatos — Aniversariantes + Frequência (Fase 3.2)
-- =============================================================================
-- PostgREST não filtra por EXTRACT(MONTH ...) nem agrega última visita, então
-- 2 RPCs guardadas (padrão da KB: SECURITY DEFINER + is_member_of_clinic +
-- search_path=public + REVOKE PUBLIC/anon + GRANT authenticated).
-- =============================================================================

-- 1. Aniversariantes do mês
CREATE OR REPLACE FUNCTION public.get_birthday_patients(
  p_clinic_id uuid,
  p_month int
)
RETURNS TABLE(
  id uuid,
  full_name text,
  phone text,
  photo_url text,
  date_of_birth date,
  day int
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_member_of_clinic(p_clinic_id) THEN
    RAISE EXCEPTION 'forbidden: clinic access denied' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT
    pt.id,
    pt.full_name,
    pt.phone,
    pt.photo_url,
    pt.date_of_birth::date,
    EXTRACT(DAY FROM pt.date_of_birth)::int AS day
  FROM public.patients pt
  WHERE pt.clinic_id = p_clinic_id
    AND pt.date_of_birth IS NOT NULL
    AND EXTRACT(MONTH FROM pt.date_of_birth) = p_month
  ORDER BY EXTRACT(DAY FROM pt.date_of_birth), pt.full_name;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.get_birthday_patients(uuid, int) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_birthday_patients(uuid, int) TO authenticated;

-- 2. Frequência de atendimentos no período (nº de consultas + última visita por paciente)
CREATE OR REPLACE FUNCTION public.get_patient_frequency(
  p_clinic_id uuid,
  p_start timestamptz,
  p_end timestamptz
)
RETURNS TABLE(
  patient_id uuid,
  full_name text,
  phone text,
  photo_url text,
  visit_count bigint,
  last_visit timestamptz
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_member_of_clinic(p_clinic_id) THEN
    RAISE EXCEPTION 'forbidden: clinic access denied' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT
    pt.id,
    pt.full_name,
    pt.phone,
    pt.photo_url,
    count(a.id)::bigint AS visit_count,
    max(a.date) AS last_visit
  FROM public.patients pt
  JOIN public.appointments a ON a.patient_id = pt.id
  WHERE pt.clinic_id = p_clinic_id
    AND a.date >= p_start
    AND a.date <= p_end
  GROUP BY pt.id, pt.full_name, pt.phone, pt.photo_url
  ORDER BY count(a.id) DESC, max(a.date) DESC;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.get_patient_frequency(uuid, timestamptz, timestamptz) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_patient_frequency(uuid, timestamptz, timestamptz) TO authenticated;

-- =============================================================================
-- Verificação: anon → 42501 / sem EXECUTE; authenticated → agregados da clínica.
-- =============================================================================
