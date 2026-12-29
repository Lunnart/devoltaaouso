REVOKE SELECT ON public.marketplace_lots FROM anon, authenticated;
REVOKE SELECT (triage_confirmed, logistics_confirmed, publication_authorized, created_by, updated_by, updated_at)
ON public.marketplace_lots FROM anon, authenticated;

GRANT SELECT (id, material_id, title, company, city, state, weight_kg, recurring, description, photo_paths, status, created_at, published_at)
ON public.marketplace_lots TO anon, authenticated;

DO $test$
DECLARE
  admin_id uuid;
  active_material_id uuid;
  lot_id uuid;
BEGIN
  SELECT user_id INTO STRICT admin_id FROM public.user_roles WHERE role = 'admin' LIMIT 1;
  SELECT id INTO STRICT active_material_id FROM public.materials WHERE active LIMIT 1;

  BEGIN
    PERFORM set_config('request.jwt.claims', json_build_object('sub', admin_id, 'role', 'authenticated')::text, true);
    PERFORM set_config('role', 'authenticated', true);

    INSERT INTO public.marketplace_lots(material_id, title, company, city, weight_kg, description)
    VALUES(active_material_id, 'Teste de permissões', 'Equipe Circular', 'Fortaleza', 1, 'Registro temporário para testar permissões.')
    RETURNING id INTO lot_id;

    UPDATE public.marketplace_lots SET title = title WHERE id = lot_id RETURNING id INTO lot_id;

    BEGIN
      PERFORM created_by FROM public.marketplace_lots WHERE false;
      RAISE EXCEPTION 'Authenticated callers must not read staff account identifiers';
    EXCEPTION WHEN insufficient_privilege THEN
      NULL;
    END;

    BEGIN
      PERFORM triage_confirmed FROM public.marketplace_lots WHERE false;
      RAISE EXCEPTION 'Authenticated callers must not read internal review flags';
    EXCEPTION WHEN insufficient_privilege THEN
      NULL;
    END;

    PERFORM set_config('role', 'anon', true);
    PERFORM id, material_id, title, company, city, state, weight_kg, recurring, description, photo_paths, status, created_at, published_at
    FROM public.marketplace_lots WHERE false;

    BEGIN
      PERFORM updated_by FROM public.marketplace_lots WHERE false;
      RAISE EXCEPTION 'Anonymous callers must not read staff account identifiers';
    EXCEPTION WHEN insufficient_privilege THEN
      NULL;
    END;

    BEGIN
      PERFORM publication_authorized FROM public.marketplace_lots WHERE false;
      RAISE EXCEPTION 'Anonymous callers must not read internal authorization flags';
    EXCEPTION WHEN insufficient_privilege THEN
      NULL;
    END;

    RAISE SQLSTATE 'P0002' USING MESSAGE = 'rollback successful test fixtures';
  EXCEPTION WHEN no_data_found THEN
    NULL;
  END;
END
$test$;