
-- Storage RLS policies for patient-files bucket
-- Users can only access files belonging to their clinic

CREATE POLICY "Clinic users can view files"
ON storage.objects FOR SELECT
TO authenticated
USING (
  bucket_id = 'patient-files'
  AND (storage.foldername(name))[1] = public.get_user_clinic_id(auth.uid())::text
);

CREATE POLICY "Clinic users can upload files"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'patient-files'
  AND (storage.foldername(name))[1] = public.get_user_clinic_id(auth.uid())::text
);

CREATE POLICY "Clinic users can update files"
ON storage.objects FOR UPDATE
TO authenticated
USING (
  bucket_id = 'patient-files'
  AND (storage.foldername(name))[1] = public.get_user_clinic_id(auth.uid())::text
);

CREATE POLICY "Clinic users can delete files"
ON storage.objects FOR DELETE
TO authenticated
USING (
  bucket_id = 'patient-files'
  AND (storage.foldername(name))[1] = public.get_user_clinic_id(auth.uid())::text
);
