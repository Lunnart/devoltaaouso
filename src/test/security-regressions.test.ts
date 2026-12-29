import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { publishedPhotoPath } from '@/lib/lots'

const read = (path: string) => readFileSync(resolve(process.cwd(), path), 'utf8')
const migration = read('drizzle/migrations/0008_restrict_admin_and_lot_photo_access.sql')

describe('security regressions', () => {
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

  it('keeps price verification and hub status changes under administrator control', () => {
    const sql = read('drizzle/migrations/0009_restrict_price_verification_and_hub_reactivation.sql')
    expect(sql).toContain("AND verification_status IN ('nao_verificado', 'expirado')")
    expect(sql).toContain("AND status = 'ativo'")
    expect(sql).toContain('Managers must not verify prices')
    expect(sql).toContain('Managers must not reactivate inactive hubs')
  })
})
