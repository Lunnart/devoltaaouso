import { z } from 'zod'
import type { Database } from '@/integrations/supabase/types'

export const lotStatuses = ['rascunho', 'em_revisao', 'publicado', 'encerrado'] as const
export const statusLabels: Record<string, string> = { rascunho: 'Rascunho', em_revisao: 'Em revisão', publicado: 'Publicado', encerrado: 'Encerrado' }
export const weightSchema = z.string().trim().regex(/^\d{1,9}([.,]\d{1,3})?$/, 'Informe kg com até três casas decimais.').transform(v => v.replace(',', '.')).refine(v => /[1-9]/.test(v), 'O peso deve ser maior que zero.')
export const lotSchema = z.object({
 id: z.string().uuid(), material_id: z.string().uuid(),
 title: z.string().trim().min(3).max(100), company: z.string().trim().min(2).max(120), city: z.string().trim().min(2).max(80),
 weight_kg: weightSchema, recurring: z.boolean(), description: z.string().trim().min(10).max(3000),
 photo_paths: z.array(z.string().max(160)).max(6),
 triage_confirmed: z.boolean(), logistics_confirmed: z.boolean(), publication_authorized: z.boolean(), status: z.enum(lotStatuses),
}).superRefine((v, ctx) => {
 if (v.photo_paths.some(p => !new RegExp(`^${v.id}/[a-f0-9-]+\\.(jpg|png|webp)$`).test(p))) ctx.addIssue({ code: 'custom', message: 'Foto inválida.', path: ['photo_paths'] })
 if (v.status === 'publicado' && !(v.triage_confirmed && v.logistics_confirmed && v.publication_authorized && v.photo_paths.length)) ctx.addIssue({ code: 'custom', message: 'Para publicar, adicione fotos e confirme todos os itens da revisão.', path: ['status'] })
})
export type LotInput = z.input<typeof lotSchema>
export type LotRecord = Database['public']['Tables']['marketplace_lots']['Row']
export const publicLotColumns = 'id,material_id,title,company,city,state,weight_kg,recurring,description,photo_paths,status,created_at,published_at'
export type PublicLotRecord = Pick<LotRecord, 'id' | 'material_id' | 'title' | 'company' | 'city' | 'state' | 'weight_kg' | 'recurring' | 'description' | 'photo_paths' | 'status' | 'created_at' | 'published_at'>
export type MaterialOption = { id: string; name: string; category: string }

export function publishedPhotoPath(row: Pick<LotRecord, 'status' | 'photo_paths'>, index: number) {
 if (row.status !== 'publicado' || !Number.isInteger(index) || index < 0 || index > 5) return null
 return row.photo_paths[index] ?? null
}
