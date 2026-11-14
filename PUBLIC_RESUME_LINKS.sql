-- Run once in Supabase SQL Editor.
-- Makes uploaded application resumes openable through a link, so the job provider
-- can view the resume from the WhatsApp message. Links contain a long random id.
-- Listing the bucket is still not allowed (no public select policy on storage.objects).
update storage.buckets
set public = true
where id = 'application-resumes';
