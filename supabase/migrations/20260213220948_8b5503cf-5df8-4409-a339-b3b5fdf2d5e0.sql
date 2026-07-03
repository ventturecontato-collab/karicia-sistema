
-- Null out orphaned professional_id references in appointments
UPDATE public.appointments SET professional_id = NULL WHERE professional_id IS NOT NULL AND professional_id NOT IN (SELECT id FROM public.professionals);

-- Now fix the FK constraint
ALTER TABLE public.appointments DROP CONSTRAINT IF EXISTS appointments_professional_id_fkey;
ALTER TABLE public.appointments ADD CONSTRAINT appointments_professional_id_fkey FOREIGN KEY (professional_id) REFERENCES public.professionals(id) ON DELETE SET NULL;
