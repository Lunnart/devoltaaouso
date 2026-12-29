import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware'
import { lotSchema, lotStatuses, publicLotColumns } from './lots'
import { assertAdmin, publicClient, toPublicLot } from './lots.server'

export const requireLotAdmin = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
 await assertAdmin(context.supabase, context.userId)
 return true
})
export const getAdminLots = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth])
 .inputValidator((v) => z.object({ page: z.number().int().min(1).max(10000), status: z.enum(lotStatuses).optional() }).parse(v))
 .handler(async ({ context, data }) => {
  await assertAdmin(context.supabase, context.userId)
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server')
  let query = supabaseAdmin.from('marketplace_lots').select('*', { count: 'exact' }).order('created_at', { ascending: false }).order('id').range((data.page - 1) * 20, data.page * 20 - 1)
  if (data.status) query = query.eq('status', data.status)
  const [{ data: rows, error, count }, { data: materials, error: materialError }] = await Promise.all([query, context.supabase.from('materials').select('id,name,category').eq('active', true).order('name')])
  if (error || materialError) throw new Error('Não foi possível carregar os lotes. Tente novamente.')
  return { rows: rows ?? [], materials: materials ?? [], count: count ?? 0 }
 })
export const saveLot = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
 .inputValidator(v => lotSchema.parse(v))
 .handler(async ({ context, data }) => {
  await assertAdmin(context.supabase, context.userId)
  const { data: saved, error } = await context.supabase.from('marketplace_lots').upsert({ ...data, weight_kg: Number(data.weight_kg) }).select('id').single()
  if (error) throw new Error('Não foi possível salvar. Confira o material ativo, as fotos e os itens de revisão.')
  return saved
 })
export const getPublicLots = createServerFn({ method: 'GET' })
 .inputValidator(v => z.object({ page: z.number().int().min(1).max(10000).default(1), q: z.string().max(100).default(''), categoria: z.string().max(80).default(''), cidade: z.string().max(80).default('') }).parse(v))
 .handler(async ({ data }) => {
  const client = publicClient()
  const { data: materials, error: me } = await client.from('materials').select('id,category').eq('active', true)
  if (me) throw new Error('Não foi possível carregar os materiais.')
  const ids = (materials ?? []).filter(m => !data.categoria || m.category === data.categoria).map(m => m.id)
  if (!ids.length) return { lots: [], count: 0 }
  let query = client.from('marketplace_lots').select(publicLotColumns, { count: 'exact' }).eq('status','publicado').in('material_id', ids).order('created_at', { ascending: false }).order('id').range((data.page - 1) * 24, data.page * 24 - 1)
  if (data.cidade) query = query.eq('city', data.cidade)
  const term = data.q.trim().replace(/[^\p{L}\p{N}\s-]/gu, '')
  if (term) query = query.or(`title.ilike.%${term}%,company.ilike.%${term}%,city.ilike.%${term}%`)
  const { data: rows, error, count } = await query
  if (error) throw new Error('Não foi possível carregar o catálogo.')
  return { lots: await Promise.all((rows ?? []).map(row => toPublicLot(row, materials?.find(m => m.id === row.material_id)?.category ?? ''))), count: count ?? 0 }
 })
export const getPublicLot = createServerFn({ method: 'GET' }).inputValidator(v => z.object({ id: z.string().uuid() }).parse(v))
 .handler(async ({ data }) => {
  const client = publicClient()
  const { data: row, error } = await client.from('marketplace_lots').select(publicLotColumns).eq('status','publicado').eq('id',data.id).maybeSingle()
  if (error) throw new Error('Não foi possível carregar o lote.')
  if (!row) return null
  const { data: material, error: me } = await client.from('materials').select('category').eq('id',row.material_id).eq('active',true).maybeSingle()
  if (me) throw new Error('Não foi possível carregar o material.')
  return material ? toPublicLot(row,material.category) : null
 })
