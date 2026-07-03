-- =============================================
-- MÓDULO DENTAL (ODONTOLOGIA) - MIGRATION
-- =============================================

-- 1. Catálogo de procedimentos odontológicos
CREATE TABLE IF NOT EXISTS public.dental_procedures_catalog (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id uuid NOT NULL REFERENCES public.clinics(id) ON DELETE CASCADE,
  name text NOT NULL,
  code text,
  category text NOT NULL DEFAULT 'Geral',
  subcategory text,
  description text,
  default_price decimal(10,2) DEFAULT 0,
  duration_minutes int DEFAULT 30,
  tooth_required boolean DEFAULT true,
  face_required boolean DEFAULT false,
  is_active boolean DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.dental_procedures_catalog ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view dental procedures for their clinic"
  ON public.dental_procedures_catalog FOR SELECT
  USING (clinic_id = public.get_user_clinic_id(auth.uid()));

CREATE POLICY "Users can manage dental procedures for their clinic"
  ON public.dental_procedures_catalog FOR ALL
  USING (clinic_id = public.get_user_clinic_id(auth.uid()));

CREATE INDEX IF NOT EXISTS idx_dental_procedures_clinic ON public.dental_procedures_catalog(clinic_id);
CREATE INDEX IF NOT EXISTS idx_dental_procedures_category ON public.dental_procedures_catalog(clinic_id, category);

-- 2. Odontogramas (container por paciente)
CREATE TABLE IF NOT EXISTS public.odontograms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id uuid NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  clinic_id uuid NOT NULL REFERENCES public.clinics(id) ON DELETE CASCADE,
  type text NOT NULL DEFAULT 'adult' CHECK (type IN ('adult', 'deciduous')),
  notes text,
  version int DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(patient_id, type)
);

ALTER TABLE public.odontograms ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view odontograms for their clinic"
  ON public.odontograms FOR SELECT
  USING (clinic_id = public.get_user_clinic_id(auth.uid()));

CREATE POLICY "Users can manage odontograms for their clinic"
  ON public.odontograms FOR ALL
  USING (clinic_id = public.get_user_clinic_id(auth.uid()));

CREATE INDEX IF NOT EXISTS idx_odontograms_patient ON public.odontograms(patient_id);
CREATE INDEX IF NOT EXISTS idx_odontograms_clinic ON public.odontograms(clinic_id);

-- 3. Condições dos dentes (por face)
CREATE TABLE IF NOT EXISTS public.tooth_conditions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  odontogram_id uuid NOT NULL REFERENCES public.odontograms(id) ON DELETE CASCADE,
  tooth_number text NOT NULL,
  face text CHECK (face IN ('vestibular', 'lingual', 'mesial', 'distal', 'oclusal', 'incisal', 'full')),
  condition text NOT NULL,
  material text,
  color text,
  notes text,
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.tooth_conditions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view tooth conditions via odontogram"
  ON public.tooth_conditions FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.odontograms o
      WHERE o.id = odontogram_id
      AND o.clinic_id = public.get_user_clinic_id(auth.uid())
    )
  );

CREATE POLICY "Users can manage tooth conditions via odontogram"
  ON public.tooth_conditions FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.odontograms o
      WHERE o.id = odontogram_id
      AND o.clinic_id = public.get_user_clinic_id(auth.uid())
    )
  );

CREATE INDEX IF NOT EXISTS idx_tooth_conditions_odontogram ON public.tooth_conditions(odontogram_id);
CREATE INDEX IF NOT EXISTS idx_tooth_conditions_tooth ON public.tooth_conditions(odontogram_id, tooth_number);

-- 4. Histórico de alterações do odontograma
CREATE TABLE IF NOT EXISTS public.odontogram_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  odontogram_id uuid NOT NULL REFERENCES public.odontograms(id) ON DELETE CASCADE,
  action text NOT NULL,
  tooth_number text,
  face text,
  old_condition text,
  new_condition text,
  old_material text,
  new_material text,
  performed_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.odontogram_history ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view odontogram history via odontogram"
  ON public.odontogram_history FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.odontograms o
      WHERE o.id = odontogram_id
      AND o.clinic_id = public.get_user_clinic_id(auth.uid())
    )
  );

CREATE POLICY "Users can manage odontogram history via odontogram"
  ON public.odontogram_history FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.odontograms o
      WHERE o.id = odontogram_id
      AND o.clinic_id = public.get_user_clinic_id(auth.uid())
    )
  );

CREATE INDEX IF NOT EXISTS idx_odontogram_history_odontogram ON public.odontogram_history(odontogram_id);

-- 5. Planos de Tratamento
CREATE TABLE IF NOT EXISTS public.treatment_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id uuid NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  clinic_id uuid NOT NULL REFERENCES public.clinics(id) ON DELETE CASCADE,
  professional_id uuid REFERENCES auth.users(id),
  odontogram_id uuid REFERENCES public.odontograms(id),
  name text NOT NULL DEFAULT 'Plano de Tratamento',
  description text,
  status text NOT NULL DEFAULT 'rascunho' CHECK (status IN ('rascunho', 'proposto', 'aprovado', 'em_andamento', 'concluido', 'cancelado')),
  total_value decimal(10,2) DEFAULT 0,
  discount_percent decimal(5,2) DEFAULT 0,
  discount_value decimal(10,2) DEFAULT 0,
  final_value decimal(10,2) DEFAULT 0,
  approved_at timestamptz,
  approved_by_patient boolean DEFAULT false,
  started_at timestamptz,
  completed_at timestamptz,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.treatment_plans ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view treatment plans for their clinic"
  ON public.treatment_plans FOR SELECT
  USING (clinic_id = public.get_user_clinic_id(auth.uid()));

CREATE POLICY "Users can manage treatment plans for their clinic"
  ON public.treatment_plans FOR ALL
  USING (clinic_id = public.get_user_clinic_id(auth.uid()));

CREATE INDEX IF NOT EXISTS idx_treatment_plans_patient ON public.treatment_plans(patient_id);
CREATE INDEX IF NOT EXISTS idx_treatment_plans_clinic ON public.treatment_plans(clinic_id);
CREATE INDEX IF NOT EXISTS idx_treatment_plans_status ON public.treatment_plans(clinic_id, status);

-- 6. Procedimentos do plano de tratamento
CREATE TABLE IF NOT EXISTS public.treatment_plan_procedures (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_id uuid NOT NULL REFERENCES public.treatment_plans(id) ON DELETE CASCADE,
  procedure_id uuid REFERENCES public.dental_procedures_catalog(id),
  procedure_name text NOT NULL,
  tooth_number text,
  tooth_face text,
  phase int DEFAULT 1,
  priority text DEFAULT 'normal' CHECK (priority IN ('urgente', 'alta', 'normal', 'baixa')),
  status text NOT NULL DEFAULT 'pendente' CHECK (status IN ('pendente', 'em_andamento', 'concluido', 'cancelado')),
  value decimal(10,2) DEFAULT 0,
  notes text,
  started_at timestamptz,
  completed_at timestamptz,
  completed_by uuid REFERENCES auth.users(id),
  sort_order int DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.treatment_plan_procedures ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view treatment procedures via plan"
  ON public.treatment_plan_procedures FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.treatment_plans tp
      WHERE tp.id = plan_id
      AND tp.clinic_id = public.get_user_clinic_id(auth.uid())
    )
  );

CREATE POLICY "Users can manage treatment procedures via plan"
  ON public.treatment_plan_procedures FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.treatment_plans tp
      WHERE tp.id = plan_id
      AND tp.clinic_id = public.get_user_clinic_id(auth.uid())
    )
  );

CREATE INDEX IF NOT EXISTS idx_treatment_procedures_plan ON public.treatment_plan_procedures(plan_id);
CREATE INDEX IF NOT EXISTS idx_treatment_procedures_status ON public.treatment_plan_procedures(plan_id, status);

-- 7. Recalls (retornos programados)
CREATE TABLE IF NOT EXISTS public.patient_recalls (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id uuid NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  clinic_id uuid NOT NULL REFERENCES public.clinics(id) ON DELETE CASCADE,
  professional_id uuid REFERENCES auth.users(id),
  recall_type text NOT NULL,
  description text,
  due_date date NOT NULL,
  interval_months int DEFAULT 6,
  status text NOT NULL DEFAULT 'pendente' CHECK (status IN ('pendente', 'agendado', 'realizado', 'cancelado', 'atrasado')),
  appointment_id uuid REFERENCES public.appointments(id),
  notes text,
  notified_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.patient_recalls ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view recalls for their clinic"
  ON public.patient_recalls FOR SELECT
  USING (clinic_id = public.get_user_clinic_id(auth.uid()));

CREATE POLICY "Users can manage recalls for their clinic"
  ON public.patient_recalls FOR ALL
  USING (clinic_id = public.get_user_clinic_id(auth.uid()));

CREATE INDEX IF NOT EXISTS idx_recalls_patient ON public.patient_recalls(patient_id);
CREATE INDEX IF NOT EXISTS idx_recalls_clinic ON public.patient_recalls(clinic_id);
CREATE INDEX IF NOT EXISTS idx_recalls_due_date ON public.patient_recalls(clinic_id, due_date);
CREATE INDEX IF NOT EXISTS idx_recalls_status ON public.patient_recalls(clinic_id, status);

-- =============================================
-- TRIGGERS para updated_at
-- =============================================

CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'set_dental_procedures_updated_at') THEN
    CREATE TRIGGER set_dental_procedures_updated_at BEFORE UPDATE ON public.dental_procedures_catalog
      FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'set_odontograms_updated_at') THEN
    CREATE TRIGGER set_odontograms_updated_at BEFORE UPDATE ON public.odontograms
      FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'set_tooth_conditions_updated_at') THEN
    CREATE TRIGGER set_tooth_conditions_updated_at BEFORE UPDATE ON public.tooth_conditions
      FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'set_treatment_plans_updated_at') THEN
    CREATE TRIGGER set_treatment_plans_updated_at BEFORE UPDATE ON public.treatment_plans
      FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'set_treatment_procedures_updated_at') THEN
    CREATE TRIGGER set_treatment_procedures_updated_at BEFORE UPDATE ON public.treatment_plan_procedures
      FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'set_patient_recalls_updated_at') THEN
    CREATE TRIGGER set_patient_recalls_updated_at BEFORE UPDATE ON public.patient_recalls
      FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
  END IF;
END $$;

-- =============================================
-- SEED: Procedimentos odontológicos padrão
-- =============================================

CREATE OR REPLACE FUNCTION public.seed_dental_procedures(p_clinic_id uuid)
RETURNS void AS $$
BEGIN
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
$$ LANGUAGE plpgsql SECURITY DEFINER;
