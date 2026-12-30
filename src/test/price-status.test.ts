import { describe, expect, it } from 'vitest'
import { priceStatus } from '@/lib/price-status'

const now = Date.parse('2026-12-30T12:00:00Z')
const confirmed = { price_type: 'cotacao_confirmada', verification_status: 'verificado', valid_from: '2026-12-01T00:00:00Z', valid_to: null }

describe('confirmed price safeguards', () => {
  it('shows a current verified quotation as confirmed', () => {
    expect(priceStatus(confirmed, now)).toEqual({ label: 'Cotação confirmada', pending: false })
  })
  it('never presents an expired quotation as confirmed', () => {
    expect(priceStatus({ ...confirmed, verification_status: 'expirado' }, now)).toEqual({ label: 'Cotação expirada · confirme com o comprador', pending: true })
  })
  it('never presents an unverified quotation as confirmed', () => {
    expect(priceStatus({ ...confirmed, verification_status: 'nao_verificado' }, now)).toEqual({ label: 'Referência estimada · não verificada', pending: true })
  })
  it('does not confirm a quotation whose validity ended', () => {
    expect(priceStatus({ ...confirmed, valid_to: '2026-12-30T12:00:00Z' }, now).pending).toBe(true)
  })
  it('does not confirm a future quotation', () => {
    expect(priceStatus({ ...confirmed, valid_from: '2027-01-01T00:00:00Z' }, now)).toEqual({ label: 'Cotação ainda não vigente', pending: true })
  })
})