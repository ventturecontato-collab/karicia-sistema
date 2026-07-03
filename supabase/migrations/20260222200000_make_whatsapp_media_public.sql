-- Make whatsapp-media bucket public so that getPublicUrl / object/public/ URLs work.
-- The bucket was created as private (public=false) but both the webhook receiver
-- and frontend use public URLs to display media. Files are still scoped by
-- clinic_id/lead_id paths.

UPDATE storage.buckets
SET public = true
WHERE id = 'whatsapp-media';
