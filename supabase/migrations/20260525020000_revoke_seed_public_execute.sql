-- =============================================================================
-- MIGRATION: Revogar EXECUTE de PUBLIC nas funções de seed (a 20260525010000
--            revogou de 'anon' mas o grant real era de PUBLIC → no-op).
-- =============================================================================
-- seed_default_categories: só é chamada por trigger (trigger_seed_default_categories)
--   → revoga de PUBLIC totalmente (trigger roda como owner, não afetado).
-- seed_dental_procedures: chamada por trigger E pelo frontend (useDentalProcedures
--   para a PRÓPRIA clínica) → adiciona guard condicional + revoga de PUBLIC, mantém
--   authenticated. Guard libera contexto de trigger (auth.uid() NULL).
-- =============================================================================

-- 1) seed_default_categories — uso interno apenas
REVOKE EXECUTE ON FUNCTION public.seed_default_categories(uuid) FROM PUBLIC;

-- 2) seed_dental_procedures — recriada com guard condicional
CREATE OR REPLACE FUNCTION public.seed_dental_procedures(p_clinic_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  -- Guard: chamada autenticada só pode semear a própria clínica.
  -- auth.uid() NULL = contexto de trigger/admin (criação de clínica) → liberado.
  IF auth.uid() IS NOT NULL AND NOT public.is_member_of_clinic(p_clinic_id) THEN
    RAISE EXCEPTION 'forbidden: clinic access denied' USING ERRCODE = '42501';
  END IF;
  INSERT INTO public.dental_procedures_catalog (clinic_id, name, code, category, default_price, duration_minutes, tooth_required, face_required)
  VALUES
    -- Diagnóstico
    (p_clinic_id, 'Consulta Inicial / Avaliação', 'DIAG-001', 'Diagnóstico', 150.00, 30, false, false),
    (p_clinic_id, 'Radiografia Periapical', 'DIAG-002', 'Diagnóstico', 35.00, 10, true, false),
    (p_clinic_id, 'Radiografia Panorâmica', 'DIAG-003', 'Diagnóstico', 120.00, 15, false, false),
    (p_clinic_id, 'Tomografia Computadorizada', 'DIAG-004', 'Diagnóstico', 350.00, 20, false, false),
    -- Prevenção
    (p_clinic_id, 'Profilaxia (Limpeza)', 'PREV-001', 'Prevenção', 180.00, 40, false, false),
    (p_clinic_id, 'Aplicação de Flúor', 'PREV-002', 'Prevenção', 80.00, 15, false, false),
    (p_clinic_id, 'Selante', 'PREV-003', 'Prevenção', 60.00, 20, true, false),
    (p_clinic_id, 'Raspagem Supragengival', 'PREV-004', 'Prevenção', 200.00, 45, false, false),
    -- Dentística (Restaurações)
    (p_clinic_id, 'Restauração Resina Simples (1 face)', 'REST-001', 'Dentística', 180.00, 40, true, true),
    (p_clinic_id, 'Restauração Resina Composta (2 faces)', 'REST-002', 'Dentística', 250.00, 50, true, true),
    (p_clinic_id, 'Restauração Resina Composta (3+ faces)', 'REST-003', 'Dentística', 350.00, 60, true, true),
    (p_clinic_id, 'Restauração Amálgama', 'REST-004', 'Dentística', 120.00, 40, true, true),
    (p_clinic_id, 'Faceta Direta em Resina', 'REST-005', 'Dentística', 500.00, 60, true, false),
    -- Endodontia
    (p_clinic_id, 'Tratamento de Canal Anterior', 'ENDO-001', 'Endodontia', 800.00, 60, true, false),
    (p_clinic_id, 'Tratamento de Canal Pré-Molar', 'ENDO-002', 'Endodontia', 1000.00, 90, true, false),
    (p_clinic_id, 'Tratamento de Canal Molar', 'ENDO-003', 'Endodontia', 1400.00, 120, true, false),
    (p_clinic_id, 'Retratamento Endodôntico', 'ENDO-004', 'Endodontia', 1200.00, 90, true, false),
    -- Periodontia
    (p_clinic_id, 'Raspagem Subgengival (por sextante)', 'PERIO-001', 'Periodontia', 250.00, 45, false, false),
    (p_clinic_id, 'Cirurgia Periodontal', 'PERIO-002', 'Periodontia', 800.00, 90, false, false),
    (p_clinic_id, 'Enxerto Gengival', 'PERIO-003', 'Periodontia', 1200.00, 90, true, false),
    -- Cirurgia
    (p_clinic_id, 'Exodontia Simples', 'CIR-001', 'Cirurgia', 250.00, 30, true, false),
    (p_clinic_id, 'Exodontia de Siso Incluso', 'CIR-002', 'Cirurgia', 600.00, 60, true, false),
    (p_clinic_id, 'Frenectomia', 'CIR-003', 'Cirurgia', 400.00, 45, false, false),
    (p_clinic_id, 'Cirurgia de Aumento de Coroa', 'CIR-004', 'Cirurgia', 900.00, 60, true, false),
    -- Prótese
    (p_clinic_id, 'Coroa Metalocerâmica', 'PROT-001', 'Prótese', 1200.00, 60, true, false),
    (p_clinic_id, 'Coroa Porcelana Pura (E-max/Zircônia)', 'PROT-002', 'Prótese', 2000.00, 60, true, false),
    (p_clinic_id, 'Prótese Parcial Removível', 'PROT-003', 'Prótese', 1500.00, 60, false, false),
    (p_clinic_id, 'Prótese Total', 'PROT-004', 'Prótese', 2500.00, 60, false, false),
    (p_clinic_id, 'Faceta de Porcelana', 'PROT-005', 'Prótese', 2200.00, 60, true, false),
    (p_clinic_id, 'Ponte Fixa (por elemento)', 'PROT-006', 'Prótese', 1300.00, 60, true, false),
    -- Implantodontia
    (p_clinic_id, 'Implante Unitário', 'IMP-001', 'Implantodontia', 3500.00, 90, true, false),
    (p_clinic_id, 'Prótese sobre Implante', 'IMP-002', 'Implantodontia', 2500.00, 60, true, false),
    (p_clinic_id, 'Enxerto Ósseo', 'IMP-003', 'Implantodontia', 1500.00, 60, true, false),
    (p_clinic_id, 'Levantamento de Seio Maxilar', 'IMP-004', 'Implantodontia', 2000.00, 90, false, false),
    -- Ortodontia
    (p_clinic_id, 'Aparelho Ortodôntico Fixo (instalação)', 'ORTO-001', 'Ortodontia', 2500.00, 90, false, false),
    (p_clinic_id, 'Manutenção Ortodôntica Mensal', 'ORTO-002', 'Ortodontia', 250.00, 30, false, false),
    (p_clinic_id, 'Alinhadores Transparentes', 'ORTO-003', 'Ortodontia', 8000.00, 60, false, false),
    (p_clinic_id, 'Contenção Fixa', 'ORTO-004', 'Ortodontia', 400.00, 30, false, false),
    -- Estética
    (p_clinic_id, 'Clareamento Caseiro', 'EST-001', 'Estética', 600.00, 30, false, false),
    (p_clinic_id, 'Clareamento a Laser', 'EST-002', 'Estética', 1200.00, 90, false, false),
    (p_clinic_id, 'Lente de Contato Dental', 'EST-003', 'Estética', 2500.00, 60, true, false),
    (p_clinic_id, 'Gengivoplastia', 'EST-004', 'Estética', 800.00, 60, false, false),
    -- Urgência
    (p_clinic_id, 'Atendimento de Urgência', 'URG-001', 'Urgência', 200.00, 30, false, false),
    (p_clinic_id, 'Cimentação Provisória', 'URG-002', 'Urgência', 80.00, 15, true, false)
  ON CONFLICT DO NOTHING;
END;
$function$;

REVOKE EXECUTE ON FUNCTION public.seed_dental_procedures(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.seed_dental_procedures(uuid) TO authenticated;

-- 3) Defesa em profundidade: tira o grant PUBLIC das 2 RPCs de leitura já
--    guardadas (o guard já bloqueia, mas anon nem precisa poder executar).
REVOKE EXECUTE ON FUNCTION public.get_leads_last_messages(uuid) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.get_response_time_metrics(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_leads_last_messages(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_response_time_metrics(uuid) TO authenticated;

-- =============================================================================
-- Verificação:
-- - anon chamando rpc/seed_dental_procedures → 401/permission denied (sem EXECUTE)
-- - authenticated chamando seed_dental_procedures(clinica alheia) → 42501
-- - criação de clínica (trigger handle_new_user) → seed roda (auth.uid() NULL)
-- - frontend seedando a própria clínica → OK
-- =============================================================================
