-- Allow patient_id to be NULL on appointments
-- Google Calendar events don't have an associated patient
ALTER TABLE public.appointments ALTER COLUMN patient_id DROP NOT NULL;
