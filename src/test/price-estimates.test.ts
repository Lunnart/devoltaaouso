import { describe, expect, it } from 'vitest'

const url = process.env['VITE_SUPABASE_URL']
const key = process.env['VITE_SUPABASE_PUBLISHABLE_KEY']

describe.skipIf(!url || !key)('approved planning estimates', () => {
  it.each([['PET', 1.8], ['VIDRO', 0.2]] as const)('%s keeps the approved amount unverified', async (code, amount) => {
    const response = await fetch(`${url}/rest/v1/material_prices?select=buy_price_per_kg,verification_status,materials!inner(code)&materials.code=eq.${code}&valid_to=is.null`, {
      headers: { apikey: key! },
    })
    expect(response.ok).toBe(true)
    const rows = await response.json() as { buy_price_per_kg: number; verification_status: string }[]
    expect(rows).toHaveLength(1)
    expect(Number(rows[0]?.buy_price_per_kg)).toBe(amount)
    expect(rows[0]?.verification_status).toBe('nao_verificado')
  })
})