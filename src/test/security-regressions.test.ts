import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { publishedPhotoPath } from '@/lib/lots'

const read = (path: string) => readFileSync(resolve(process.cwd(), path), 'utf8')
const migration = read('drizzle/migrations/0008_restrict_admin_and_lot_photo_access.sql')

describe('security regressions', () => {
  it('ends hub management on deactivation and preserves database-role checks', () => {
    const sql = read('drizzle/migrations/0012_restrict_inactive_hub_and_confirmed_prices.sql')
    expect(sql).toContain('JOIN public.hubs h ON h.id = ur.hub_id')
    expect(sql).toContain("AND h.status = 'ativo'")
    expect(sql).toContain('Managers must not read prices from inactive hubs')
    expect(sql).toContain('Managers must not update prices from inactive hubs')
    expect(sql).toContain('Managers must not insert prices into inactive hubs')
    expect(sql).toContain('Administrators must retain inactive hub history access')
  })

  it('reserves verified confirmed quotations for administrators', () => {
    const sql = read('drizzle/migrations/0012_restrict_inactive_hub_and_confirmed_prices.sql')
    expect(sql).toContain("CHECK (price_type <> 'cotacao_confirmada' OR verification_status = 'verificado')")
    expect(sql.match(/AND price_type <> 'cotacao_confirmada'/g)).toHaveLength(2)
    expect(sql).toContain('Managers must not insert confirmed prices')
    expect(sql).toContain('Managers must not update prices to confirmed')
    expect(sql).toContain('Administrators must be able to register verified confirmed prices')
  })

  it('requires authentication before the assistant can use AI credits', () => {
    const source = read('src/lib/assistant.functions.ts')
    expect(source).toContain("export const askAssistant = createServerFn({ method: 'POST' })\n  .middleware([requireSupabaseAuth])")
  })

  it('does not grant administrator access from an email-based signup trigger', () => {
    expect(migration).toContain('DROP TRIGGER IF EXISTS on_auth_user_founder_admin ON auth.users;')
    expect(migration).toContain('DROP FUNCTION IF EXISTS public.grant_founder_admin();')
  })

  it('removes unbound photo reads and binds team reads to the uploader', () => {
    expect(migration).toContain('DROP POLICY IF EXISTS "Fotos de lotes publicadas" ON storage.objects;')
    expect(migration).toContain('DROP POLICY IF EXISTS "Equipe e usuários veem fotos autorizadas" ON storage.objects;')
    expect(migration).toContain('owner_id = (SELECT auth.uid()::text)')
  })

  it('checks publication on every public photo request instead of exposing signed URLs', () => {
    const source = read('src/lib/lots.server.ts')
    expect(source).not.toContain('createSignedUrls')
    expect(source).toContain(".from('marketplace_lots')")
    expect(source).toContain(".eq('status', 'publicado')")
    expect(source).toContain(".download(path)")
    const route = read('src/routes/api/lot-photos.$lotId.$photoIndex.ts')
    expect(route).toContain("'Cache-Control': 'no-store'")
  })

  it('denies a photo path as soon as its lot is no longer published', () => {
    const lot = { status: 'publicado', photo_paths: ['lote/foto.webp'] }
    expect(publishedPhotoPath(lot, 0)).toBe('lote/foto.webp')
    expect(publishedPhotoPath({ ...lot, status: 'encerrado' }, 0)).toBeNull()
    expect(publishedPhotoPath({ ...lot, status: 'rascunho' }, 0)).toBeNull()
  })

  it('does not expose internal review or staff columns through public lot reads', () => {
    const sql = read('drizzle/migrations/0010_limit_public_marketplace_lot_columns.sql')
    expect(sql).toContain('REVOKE SELECT ON public.marketplace_lots FROM anon, authenticated;')
    expect(sql).toContain('GRANT SELECT (id, material_id, title, company, city, state, weight_kg, recurring, description, photo_paths, status, created_at, published_at)')
    expect(sql).toContain('Anonymous callers must not read staff account identifiers')
    const functions = read('src/lib/lots.functions.ts')
    expect(functions).toContain('.select(publicLotColumns')
    expect(functions).toContain("supabaseAdmin.from('marketplace_lots')")
  })

  it('limits personal profile reads to the owner and administrators', () => {
    const sql = read('drizzle/migrations/0011_restrict_profile_personal_data_reads.sql')
    expect(sql).toContain('ALTER POLICY "Ver o próprio perfil" ON public.profiles')
    expect(sql).toContain('USING ((SELECT auth.uid()) = id);')
    expect(sql).toContain('Hub managers must not read other members personal profiles')
    expect(sql).toContain('Users must still read their own profile')
    expect(sql).toContain('Administrators must retain profile management access')
  })

  it('keeps price verification and hub status changes under administrator control', () => {
    const sql = read('drizzle/migrations/0009_restrict_price_verification_and_hub_reactivation.sql')
    expect(sql).toContain("AND verification_status IN ('nao_verificado', 'expirado')")
    expect(sql).toContain("AND status = 'ativo'")
    expect(sql).toContain('Managers must not verify prices')
    expect(sql).toContain('Managers must not reactivate inactive hubs')
  })
})
