-- Mudar default de ai_enabled para true (IA ativada por padrão em novos leads)
ALTER TABLE public.leads ALTER COLUMN ai_enabled SET DEFAULT true;

-- Atualizar leads existentes que ainda estão com false
UPDATE public.leads SET ai_enabled = true WHERE ai_enabled = false;
