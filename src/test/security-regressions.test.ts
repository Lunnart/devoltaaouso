import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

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

  it('signs public lot photos only in the server helper', () => {
    const source = read('src/lib/lots.server.ts')
    expect(source).toContain("supabaseAdmin.storage.from('lot-photos').createSignedUrls")
    expect(source).not.toContain("client.storage.from('lot-photos')")
  })
})
