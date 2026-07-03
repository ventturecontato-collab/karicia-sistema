
-- Add columns to consultation_signatures
ALTER TABLE public.consultation_signatures
ADD COLUMN IF NOT EXISTS signature_type TEXT DEFAULT 'drawn',
ADD COLUMN IF NOT EXISTS user_agent TEXT;

-- Add consultation_id to prescriptions
ALTER TABLE public.prescriptions
ADD COLUMN IF NOT EXISTS consultation_id UUID REFERENCES public.consultations(id);
