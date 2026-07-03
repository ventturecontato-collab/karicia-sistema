-- =============================================================================
-- MIGRATION: appointments.kind — diferencia Agendamento / Bloqueio / Lembrete / Evento
-- =============================================================================
-- A agenda passa a suportar 4 tipos de item no calendário (estilo Clínica
-- Experts: FAB com ações distintas). Tudo numa fonte só (appointments), as
-- views já renderizam juntos com estilo por tipo.
--   appointment = consulta/agendamento de paciente (default — comportamento atual)
--   block       = bloqueio de horário (profissional indisponível)
--   reminder     = lembrete (sem paciente)
--   event        = evento interno (reunião, etc; sem paciente)
-- =============================================================================

ALTER TABLE public.appointments
  ADD COLUMN IF NOT EXISTS kind text NOT NULL DEFAULT 'appointment';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.check_constraints
    WHERE constraint_name = 'appointments_kind_check'
  ) THEN
    ALTER TABLE public.appointments
      ADD CONSTRAINT appointments_kind_check
      CHECK (kind IN ('appointment', 'block', 'reminder', 'event'));
  END IF;
END $$;

-- Index parcial — filtrar bloqueios/eventos por clínica é comum nas views
CREATE INDEX IF NOT EXISTS idx_appointments_kind
  ON public.appointments(clinic_id, kind);

-- Linhas existentes já viram 'appointment' pelo DEFAULT. Sem RLS nova:
-- herda as policies de appointments (já scoped por clinic_id).
