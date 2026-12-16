CREATE TABLE public.marketplace_lots (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 material_id uuid NOT NULL REFERENCES public.materials(id),
 title text NOT NULL CHECK (char_length(title) BETWEEN 3 AND 100),
 company text NOT NULL CHECK (char_length(company) BETWEEN 2 AND 120),
 city text NOT NULL CHECK (char_length(city) BETWEEN 2 AND 80),
 state text NOT NULL DEFAULT 'CE' CHECK (state = 'CE'),
 weight_kg numeric(12,3) NOT NULL CHECK (weight_kg > 0),
 recurring boolean NOT NULL DEFAULT false,
 description text NOT NULL CHECK (char_length(description) BETWEEN 10 AND 3000),
 photo_paths text[] NOT NULL DEFAULT '{}' CHECK (cardinality(photo_paths) <= 6),
 triage_confirmed boolean NOT NULL DEFAULT false,
 logistics_confirmed boolean NOT NULL DEFAULT false,
 publication_authorized boolean NOT NULL DEFAULT false,
 status text NOT NULL DEFAULT 'rascunho' CHECK (status IN ('rascunho','em_revisao','publicado','encerrado')),
 created_by uuid NOT NULL DEFAULT auth.uid(),
 updated_by uuid NOT NULL DEFAULT auth.uid(),
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 published_at timestamptz
);
CREATE INDEX marketplace_lots_material_id_idx ON public.marketplace_lots(material_id);
CREATE INDEX marketplace_lots_status_created_idx ON public.marketplace_lots(status,created_at DESC,id);
CREATE INDEX marketplace_lots_created_by_idx ON public.marketplace_lots(created_by);
CREATE INDEX marketplace_lots_updated_by_idx ON public.marketplace_lots(updated_by);
GRANT SELECT ON public.marketplace_lots TO anon;
GRANT SELECT,INSERT,UPDATE ON public.marketplace_lots TO authenticated;
GRANT ALL ON public.marketplace_lots TO service_role;
ALTER TABLE public.marketplace_lots ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Visitantes veem lotes publicados" ON public.marketplace_lots FOR SELECT TO anon USING (status='publicado' AND material_id IN (SELECT id FROM public.materials WHERE active));
CREATE POLICY "Usuários veem lotes autorizados" ON public.marketplace_lots FOR SELECT TO authenticated USING ((SELECT public.has_role((SELECT auth.uid()),'admin')) OR (status='publicado' AND material_id IN (SELECT id FROM public.materials WHERE active)));
CREATE POLICY "Administradores cadastram lotes" ON public.marketplace_lots FOR INSERT TO authenticated WITH CHECK ((SELECT public.has_role((SELECT auth.uid()),'admin')));
CREATE POLICY "Administradores editam lotes" ON public.marketplace_lots FOR UPDATE TO authenticated USING ((SELECT public.has_role((SELECT auth.uid()),'admin'))) WITH CHECK ((SELECT public.has_role((SELECT auth.uid()),'admin')));
CREATE FUNCTION public.validate_marketplace_lot() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
 IF TG_OP='INSERT' THEN NEW.created_by := auth.uid(); END IF;
 NEW.updated_by := auth.uid(); NEW.updated_at := now();
 IF NOT EXISTS (SELECT 1 FROM public.materials WHERE id=NEW.material_id AND active) THEN RAISE EXCEPTION 'Material não autorizado ou inativo'; END IF;
 IF EXISTS (SELECT 1 FROM unnest(NEW.photo_paths) p WHERE p !~ ('^' || NEW.id::text || '/[a-f0-9-]+\.(jpg|png|webp)$')) THEN RAISE EXCEPTION 'Caminho de foto inválido'; END IF;
 IF NEW.status='publicado' THEN
  IF NOT (NEW.triage_confirmed AND NEW.logistics_confirmed AND NEW.publication_authorized) OR cardinality(NEW.photo_paths)=0 THEN RAISE EXCEPTION 'Confirme revisão, logística, autorização e fotos antes de publicar'; END IF;
  IF EXISTS (SELECT 1 FROM unnest(NEW.photo_paths) p WHERE NOT EXISTS (SELECT 1 FROM storage.objects o WHERE o.bucket_id='lot-photos' AND o.name=p)) THEN RAISE EXCEPTION 'Foto não encontrada'; END IF;
  IF TG_OP='INSERT' OR OLD.status <> 'publicado' THEN NEW.published_at := now(); END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER validate_marketplace_lot BEFORE INSERT OR UPDATE ON public.marketplace_lots FOR EACH ROW EXECUTE FUNCTION public.validate_marketplace_lot();
CREATE POLICY "Fotos de lotes publicadas" ON storage.objects FOR SELECT TO anon USING (bucket_id='lot-photos' AND EXISTS (SELECT 1 FROM public.marketplace_lots l WHERE l.status='publicado' AND name=ANY(l.photo_paths)));
CREATE POLICY "Equipe e usuários veem fotos autorizadas" ON storage.objects FOR SELECT TO authenticated USING (bucket_id='lot-photos' AND ((SELECT public.has_role((SELECT auth.uid()),'admin')) OR EXISTS (SELECT 1 FROM public.marketplace_lots l WHERE l.status='publicado' AND name=ANY(l.photo_paths))));
CREATE POLICY "Equipe envia fotos de lotes" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id='lot-photos' AND (SELECT public.has_role((SELECT auth.uid()),'admin')));
