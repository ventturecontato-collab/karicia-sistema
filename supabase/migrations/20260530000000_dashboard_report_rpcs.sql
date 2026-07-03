-- =============================================================================
-- MIGRATION: RPCs de relatório do Dashboard (Fase 2)
-- =============================================================================
-- 3 RPCs SECURITY DEFINER com guard de tenant (padrão da KB de segurança:
-- is_member_of_clinic + search_path=public + REVOKE de PUBLIC + GRANT
-- authenticated). Todas recebem (clinic_id, start, end) e agregam appointments
-- no período. Usadas pelo /dashboard com filtro Diária/Semanal/Mensal/Anual.
-- =============================================================================

-- 1. Contagem de agendamentos por status (5 categorias)
CREATE OR REPLACE FUNCTION public.get_appointments_status_counts(
  p_clinic_id uuid,
  p_start timestamptz,
  p_end timestamptz
)
RETURNS TABLE(status text, count bigint)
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
  SELECT a.status, count(*)::bigint
  FROM public.appointments a
  WHERE a.clinic_id = p_clinic_id
    AND a.date >= p_start
    AND a.date <= p_end
  GROUP BY a.status;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.get_appointments_status_counts(uuid, timestamptz, timestamptz) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_appointments_status_counts(uuid, timestamptz, timestamptz) TO authenticated;

-- 2. Agendamentos por profissional
CREATE OR REPLACE FUNCTION public.get_appointments_by_professional(
  p_clinic_id uuid,
  p_start timestamptz,
  p_end timestamptz
)
RETURNS TABLE(professional_id uuid, professional_name text, count bigint)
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
  SELECT p.id, p.name, count(a.id)::bigint
  FROM public.appointments a
  JOIN public.professionals p ON p.id = a.professional_id
  WHERE a.clinic_id = p_clinic_id
    AND a.date >= p_start
    AND a.date <= p_end
    AND a.professional_id IS NOT NULL
  GROUP BY p.id, p.name
  ORDER BY count(a.id) DESC;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.get_appointments_by_professional(uuid, timestamptz, timestamptz) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_appointments_by_professional(uuid, timestamptz, timestamptz) TO authenticated;

-- 3. Dias/horários mais movimentados (dow 0=domingo..6=sábado; hour 0..23)
CREATE OR REPLACE FUNCTION public.get_busiest_slots(
  p_clinic_id uuid,
  p_start timestamptz,
  p_end timestamptz
)
RETURNS TABLE(dow int, hour int, count bigint)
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
    EXTRACT(DOW FROM a.date)::int AS dow,
    EXTRACT(HOUR FROM a.date)::int AS hour,
    count(*)::bigint
  FROM public.appointments a
  WHERE a.clinic_id = p_clinic_id
    AND a.date >= p_start
    AND a.date <= p_end
  GROUP BY 1, 2;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.get_busiest_slots(uuid, timestamptz, timestamptz) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_busiest_slots(uuid, timestamptz, timestamptz) TO authenticated;

-- =============================================================================
-- Verificação:
-- - anon chamando qualquer um → 42501 (guard) / sem EXECUTE (PUBLIC revogado)
-- - authenticated da clínica → retorna agregados do período
-- =============================================================================
