-- Mise à jour du 2026-12-28. À coller une fois dans Supabase : SQL Editor > New query > Run. Peut être collé deux fois sans risque.

-- Effacer une photo demande aussi le droit de la voir : sans cette règle, les anciennes photos restaient dans le stockage.
drop policy if exists "membres voient les photos" on storage.objects;
create policy "membres voient les photos" on storage.objects for select to authenticated
  using (bucket_id = 'photos' and public.moi() is not null);

-- Photos des sites web : souvent en PNG ou WebP, refusées jusqu'ici.
update storage.buckets set allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'] where id = 'photos';

-- Doit afficher une ligne avec les trois formats.
select id, allowed_mime_types from storage.buckets where id = 'photos';
