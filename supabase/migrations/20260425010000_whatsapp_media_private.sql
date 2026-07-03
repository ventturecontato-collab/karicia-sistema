-- Reverte o bucket "whatsapp-media" para privado (public = false).
--
-- Justificativa de segurança/LGPD: com bucket publico, audios, imagens e
-- documentos de conversas com pacientes sao acessiveis por qualquer pessoa
-- que adivinhe os UUIDs do path. Isso foi aberto na migration
-- 20260222200000_make_whatsapp_media_public.sql para simplificar getPublicUrl,
-- mas o frontend ja foi migrado para usar createSignedUrl(path, TTL).
--
-- As RLS policies em storage.objects (ver 20260221120000_security_hardening.sql)
-- continuam limitando SELECT/INSERT/UPDATE/DELETE por clinic_id — nao precisa
-- mudar nada alem do flag do bucket.

UPDATE storage.buckets
SET public = false
WHERE id = 'whatsapp-media';
