DROP TRIGGER IF EXISTS on_auth_user_founder_admin ON auth.users;
DROP FUNCTION IF EXISTS public.grant_founder_admin();

DROP POLICY IF EXISTS "Fotos de lotes publicadas" ON storage.objects;
DROP POLICY IF EXISTS "Equipe e usuários veem fotos autorizadas" ON storage.objects;

CREATE POLICY "Equipe lê próprias fotos de lotes"
ON storage.objects
FOR SELECT
TO authenticated
USING (
  bucket_id = 'lot-photos'
  AND owner_id = (SELECT auth.uid()::text)
  AND (SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role))
);

CREATE OR REPLACE FUNCTION public.validate_marketplace_lot()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  IF TG_OP = 'INSERT' THEN
    NEW.created_by := auth.uid();
  END IF;
  NEW.updated_by := auth.uid();
  NEW.updated_at := now();

  IF NOT EXISTS (
    SELECT 1 FROM public.materials
    WHERE id = NEW.material_id AND active
  ) THEN
    RAISE EXCEPTION 'Material não autorizado ou inativo';
  END IF;

  IF EXISTS (
    SELECT 1 FROM unnest(NEW.photo_paths) p
    WHERE p !~ ('^' || NEW.id::text || '/[a-f0-9-]+\.(jpg|png|webp)$')
  ) THEN
    RAISE EXCEPTION 'Caminho de foto inválido';
  END IF;

  IF NEW.status = 'publicado' THEN
    IF NOT (NEW.triage_confirmed AND NEW.logistics_confirmed AND NEW.publication_authorized)
      OR cardinality(NEW.photo_paths) = 0 THEN
      RAISE EXCEPTION 'Confirme revisão, logística, autorização e fotos antes de publicar';
    END IF;
    IF EXISTS (
      SELECT 1 FROM unnest(NEW.photo_paths) p
      WHERE NOT EXISTS (
        SELECT 1 FROM storage.objects o
        WHERE o.bucket_id = 'lot-photos' AND o.name = p
      )
    ) THEN
      RAISE EXCEPTION 'Foto não encontrada';
    END IF;
    IF TG_OP = 'INSERT' OR OLD.status <> 'publicado' THEN
      NEW.published_at := now();
    END IF;
  END IF;
  RETURN NEW;
END
$function$;

COMMENT ON FUNCTION public.validate_marketplace_lot() IS 'Valida o lote e a existência das fotos; acesso ao armazenamento limitado à validação da publicação.';