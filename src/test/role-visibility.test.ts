import { describe, expect, it } from 'vitest'
import { existsSync, readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

const URL = process.env['VITE_SUPABASE_URL']
const KEY = process.env['VITE_SUPABASE_PUBLISHABLE_KEY']
const SESSION = join(homedir(), '.cache/lovable-auth/session.json')
// Existing administrator: testing a real positive role prevents a false pass
// from looking up an account that never had this role.
const ADMIN = '53125f05-8e9f-4450-b735-bc780082b4e7'

async function hasRole(userId: string, role: string, token?: string) {
  const res = await fetch(`${URL}/rest/v1/rpc/has_role`, {
    method: 'POST',
    headers: {
      apikey: KEY!,
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ _user_id: userId, _role: role }),
  })
  expect(res.ok).toBe(true)
  return res.json() as Promise<boolean>
}

describe.skipIf(!URL || !KEY)('account role privacy', () => {
  it('visitors cannot discover an existing administrator role', async () => {
    expect(await hasRole(ADMIN, 'admin')).toBe(false)
  })

  it.skipIf(!existsSync(SESSION))('administrators retain their own role check', async () => {
    const { session } = JSON.parse(readFileSync(SESSION, 'utf8'))
    expect(session.user.id).toBe(ADMIN)
    expect(await hasRole(session.user.id, 'admin', session.access_token)).toBe(true)
  })

  it.skipIf(!existsSync(SESSION))('administrators retain other account role checks', async () => {
    const { session } = JSON.parse(readFileSync(SESSION, 'utf8'))
    const res = await fetch(`${URL}/rest/v1/user_roles?select=user_id&role=eq.participante&user_id=neq.${session.user.id}`, {
      headers: { apikey: KEY!, Authorization: `Bearer ${session.access_token}` },
    })
    expect(res.ok).toBe(true)
    const rows = await res.json() as { user_id: string }[]
    expect(rows.length).toBeGreaterThan(0)
    const participant = rows[0]
    if (!participant) throw new Error('A participant is required for the role privacy regression')
    expect(await hasRole(participant.user_id, 'participante', session.access_token)).toBe(true)
  })
})