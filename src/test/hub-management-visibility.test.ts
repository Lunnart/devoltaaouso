import { describe, expect, it } from 'vitest'
import { existsSync, readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

const URL = process.env['VITE_SUPABASE_URL']
const KEY = process.env['VITE_SUPABASE_PUBLISHABLE_KEY']
const SESSION = join(homedir(), '.cache/lovable-auth/session.json')
const OTHER_USER = '00000000-0000-4000-8000-000000000001'
const OTHER_HUB = '00000000-0000-4000-8000-000000000002'

async function checkHubManagement(token?: string) {
  return fetch(`${URL}/rest/v1/rpc/manages_hub`, {
    method: 'POST',
    headers: {
      apikey: KEY!,
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ _user_id: OTHER_USER, _hub_id: OTHER_HUB }),
  })
}

describe.skipIf(!URL || !KEY)('hub management privacy', () => {
  it('visitors cannot check which hub another user manages', async () => {
    const res = await checkHubManagement()
    expect(res.ok).toBe(false)
    expect([401, 403]).toContain(res.status)
  })

  it.skipIf(!existsSync(SESSION))('administrators retain hub management checks', async () => {
    const token = JSON.parse(readFileSync(SESSION, 'utf8')).session.access_token
    const res = await checkHubManagement(token)
    expect(res.ok).toBe(true)
    expect(await res.json()).toBe(false)
  })
})
