CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
 SELECT COALESCE(
   (SELECT auth.uid()) IS NOT NULL
   AND (_user_id = (SELECT auth.uid()) OR EXISTS (
     SELECT 1 FROM public.user_roles caller
     WHERE caller.user_id = (SELECT auth.uid()) AND caller.role = 'admin'::public.app_role
   ))
   AND EXISTS (
     SELECT 1 FROM public.user_roles target
     WHERE target.user_id = _user_id AND target.role = _role
   ), false);
$$;
COMMENT ON FUNCTION public.has_role(uuid, public.app_role) IS 'Only the authenticated account or an administrator may inspect account roles; anonymous calls return false to preserve public RLS reads.';

-- Keep anonymous execution for public policies, but never expose account roles.
DO $test$
DECLARE
 admin_id uuid;
 participant_id uuid;
 stranger_id uuid := gen_random_uuid();
 original_claims text := current_setting('request.jwt.claims', true);
 original_sub text := current_setting('request.jwt.claim.sub', true);
 found_count integer;
BEGIN
 SELECT user_id INTO STRICT admin_id FROM public.user_roles WHERE role='admin' LIMIT 1;
 SELECT user_id INTO STRICT participant_id FROM public.user_roles r WHERE role='participante' AND NOT EXISTS (SELECT 1 FROM public.user_roles a WHERE a.user_id=r.user_id AND a.role='admin') LIMIT 1;
 PERFORM set_config('request.jwt.claim.sub','',true);
 PERFORM set_config('request.jwt.claims','{}',true);
 PERFORM set_config('role','anon',true);
 IF public.has_role(admin_id,'admin') IS DISTINCT FROM false THEN RAISE EXCEPTION 'Anonymous role lookup leaks permissions'; END IF;
 SELECT count(*) INTO found_count FROM public.materials WHERE active=false;
 IF found_count<>0 THEN RAISE EXCEPTION 'Anonymous users see retired materials'; END IF;
 PERFORM count(*) FROM public.materials;
 PERFORM count(*) FROM public.hubs;
 PERFORM count(*) FROM public.material_prices;
 PERFORM set_config('role','postgres',true);
 PERFORM set_config('request.jwt.claims',json_build_object('sub',stranger_id,'role','authenticated')::text,true);
 PERFORM set_config('role','authenticated',true);
 IF public.has_role(admin_id,'admin') IS DISTINCT FROM false THEN RAISE EXCEPTION 'Nonadministrators can inspect another account'; END IF;
 PERFORM set_config('role','postgres',true);
 PERFORM set_config('request.jwt.claims',json_build_object('sub',participant_id,'role','authenticated')::text,true);
 PERFORM set_config('role','authenticated',true);
 IF public.has_role(participant_id,'participante') IS DISTINCT FROM true THEN RAISE EXCEPTION 'Self role lookup stopped working'; END IF;
 IF public.has_role(admin_id,'admin') IS DISTINCT FROM false THEN RAISE EXCEPTION 'Participant can inspect administrator'; END IF;
 PERFORM set_config('role','postgres',true);
 PERFORM set_config('request.jwt.claims',json_build_object('sub',admin_id,'role','authenticated')::text,true);
 PERFORM set_config('role','authenticated',true);
 IF public.has_role(admin_id,'admin') IS DISTINCT FROM true THEN RAISE EXCEPTION 'Administrator self lookup stopped working'; END IF;
 IF public.has_role(participant_id,'participante') IS DISTINCT FROM true THEN RAISE EXCEPTION 'Administrator cross-account lookup stopped working'; END IF;
 SELECT count(*) INTO found_count FROM public.user_roles WHERE user_id=participant_id;
 IF found_count=0 THEN RAISE EXCEPTION 'Administrator role visibility stopped working'; END IF;
 PERFORM set_config('role','postgres',true);
 PERFORM set_config('request.jwt.claims',COALESCE(original_claims,''),true);
 PERFORM set_config('request.jwt.claim.sub',COALESCE(original_sub,''),true);
END $test$;