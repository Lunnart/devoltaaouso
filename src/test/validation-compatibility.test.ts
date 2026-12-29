import { describe, expect, it } from 'vitest'
import { contactSchema } from '@/lib/contact'
import { lotSchema, weightSchema } from '@/lib/lots'

const lot = {
  id: '11111111-1111-4111-8111-111111111111',
  material_id: '22222222-2222-4222-8222-222222222222',
  title: 'Lote de PET', company: 'Cooperativa Circular', city: 'Fortaleza',
  weight_kg: '12,345', recurring: false, description: 'PET separado para coleta.',
  photo_paths: [], triage_confirmed: false, logistics_confirmed: false,
  publication_authorized: false, status: 'rascunho',
}
const photo = `${lot.id}/33333333-3333-4333-8333-333333333333.webp`

describe('validation compatibility with zod 4', () => {
  it('preserves contact trimming and optional fields', () => {
    const result = contactSchema.parse({ name: ' Ana Souza ', email: ' ana@empresa.com.br ', company: ' Coop Circular ', message: ' Quero enviar uma proposta. ', consent: true })
    expect(result.name).toBe('Ana Souza')
    expect(result.email).toBe('ana@empresa.com.br')
    expect(result.company).toBe('Coop Circular')
    expect(result.message).toBe('Quero enviar uma proposta.')
  })
  it('rejects an invalid contact email', () => {
    expect(contactSchema.safeParse({ name: 'Ana Souza', email: 'invalid', company: 'Coop Circular', message: 'Quero enviar uma proposta.', consent: true }).success).toBe(false)
  })
  it('preserves exact decimal weight normalization', () => {
    expect(weightSchema.parse(' 12,345 ')).toBe('12.345')
    expect(weightSchema.parse('12.300')).toBe('12.300')
  })
  it('rejects zero, negative and overprecision weights', () => {
    for (const value of ['0', '0.000', '-1', '1.2345']) expect(weightSchema.safeParse(value).success).toBe(false)
  })
  it('accepts a draft without review confirmations or photos', () => {
    expect(lotSchema.parse(lot).weight_kg).toBe('12.345')
  })
  it('requires all confirmations and a photo before publication', () => {
    expect(lotSchema.safeParse({ ...lot, status: 'publicado' }).success).toBe(false)
    const ready = { ...lot, status: 'publicado', photo_paths: [photo], triage_confirmed: true, logistics_confirmed: true, publication_authorized: true }
    expect(lotSchema.safeParse(ready).success).toBe(true)
    for (const key of ['triage_confirmed', 'logistics_confirmed', 'publication_authorized']) expect(lotSchema.safeParse({ ...ready, [key]: false }).success).toBe(false)
    expect(lotSchema.safeParse({ ...ready, photo_paths: [] }).success).toBe(false)
  })
  it('rejects photos belonging to another lot and more than six photos', () => {
    expect(lotSchema.safeParse({ ...lot, photo_paths: [photo.replace(lot.id, lot.material_id)] }).success).toBe(false)
    expect(lotSchema.safeParse({ ...lot, photo_paths: Array(7).fill(photo) }).success).toBe(false)
  })
  it('preserves issue paths and messages used by the lot editor', () => {
    const result = lotSchema.safeParse({ ...lot, status: 'publicado' })
    expect(result.success).toBe(false)
    if (!result.success) expect(result.error.issues).toContainEqual(expect.objectContaining({ path: ['status'], message: 'Para publicar, adicione fotos e confirme todos os itens da revisão.' }))
  })
})