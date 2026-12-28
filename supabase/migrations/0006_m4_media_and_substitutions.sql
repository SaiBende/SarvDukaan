-- M4: shopkeeper-proposed substitutions + private storage bucket for outbound
-- voice replies. Apply after 0005_order_completion.sql.

-- 1. When the shopkeeper marks an item unavailable and proposes a replacement,
--    the replacement is stored explicitly on the order item so the bill and
--    later status/bill replays keep showing the old → new substitution.
alter table public.order_items
  add column if not exists substitute text;

-- 2. Private bucket for short-lived outbound voice notes (OGG/Opus). Voice
--    replies are uploaded with the server-only secret key and shared with
--    Twilio through short-lived signed URLs; no public bucket policy is needed.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'sarvdukaan-media',
  'sarvdukaan-media',
  false,
  1048576,
  array['audio/ogg']
)
on conflict (id) do nothing;
