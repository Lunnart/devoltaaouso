import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/integrations/supabase/types'
import type { Lot } from './marketplace'
import { publishedPhotoPath, type PublicLotRecord } from './lots'
import { supabaseAdmin } from '@/integrations/supabase/client.server'

export function publicClient() {
 const key = process.env['SUPABASE_PUBLISHABLE_KEY']!
 return createClient<Database>(process.env['SUPABASE_URL']!, key, {
  auth: { persistSession: false, autoRefreshToken: false },
  global: { fetch: (input, init) => {
   const headers = new Headers(init?.headers)
   if (key.startsWith('sb_') && headers.get('Authorization') === `Bearer ${key}`) headers.delete('Authorization')
   headers.set('apikey', key)
   return fetch(input, { ...init, headers })
  } },
 })
}
export async function assertAdmin(client: SupabaseClient<Database>, userId: string) {
 const { data, error } = await client.rpc('has_role', { _user_id: userId, _role: 'admin' })
 if (error || data !== true) throw new Error('Acesso restrito à equipe administradora.')
}
export async function toPublicLot(row: PublicLotRecord, category: string): Promise<Lot> {
 const gallery = row.photo_paths.map((_, index) => `/api/lot-photos/${row.id}/${index}`)
 return { id: row.id, title: row.title, company: row.company, category, city: row.city, state: 'CE',
  weight: `${new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 3 }).format(Number(row.weight_kg))} kg${row.recurring ? '/mês' : ''}`,
  recurring: row.recurring, description: row.description, image: gallery[0] ?? '', gallery, price: null, unit: '', real: true,
 }
}
export async function getPublicLotPhoto(lotId: string, index: number) {
 const client = publicClient()
 const { data: lot, error } = await client.from('marketplace_lots').select('status,photo_paths').eq('id', lotId).eq('status', 'publicado').maybeSingle()
 if (error || !lot) return null
 const path = publishedPhotoPath(lot, index)
 if (!path) return null
 const { data: photo, error: photoError } = await supabaseAdmin.storage.from('lot-photos').download(path)
 return photoError ? null : photo
}
