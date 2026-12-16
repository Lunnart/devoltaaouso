import { createFileRoute, Link, redirect } from '@tanstack/react-router'
import { useSuspenseQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Plus, ClipboardCheck } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { LotEditor } from '@/components/lot-editor'
import { LotRouteError, LotNotFound } from '@/components/lot-route-error'
import { requireLotAdmin } from '@/lib/lots.functions'
import { adminLotsOptions } from '@/lib/lots.queries'
import { lotStatuses, statusLabels, type LotRecord } from '@/lib/lots'

export const Route = createFileRoute('/_authenticated/admin-lotes')({
 validateSearch: (s: Record<string, unknown>): { status?: string; page?: number } => ({ ...(typeof s['status'] === 'string' ? { status: s['status'] } : {}), ...(typeof s['page'] === 'number' ? { page: s['page'] } : {}) }),
 loaderDeps: ({ search }) => ({ page: Math.max(1, Math.min(10000, Math.floor(search.page ?? 1))), status: lotStatuses.find(v => v === search.status) }),
 beforeLoad: async () => { try { await requireLotAdmin() } catch { throw redirect({ to: '/conta' }) } },
 loader: ({ context, deps }) => context.queryClient.ensureQueryData(adminLotsOptions(context.user.id, deps.page, deps.status)),
 head: () => ({ meta: [{ title: 'Gestão de lotes | Circular' }, { name: 'description', content: 'Área da equipe para revisar e publicar lotes reais.' }, { name: 'robots', content: 'noindex,nofollow' }, { property: 'og:title', content: 'Gestão de lotes | Circular' }, { property: 'og:description', content: 'Revisão e publicação pela equipe.' }, { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary' }] }),
 errorComponent: LotRouteError, notFoundComponent: LotNotFound,
 component: AdminLots,
})
function AdminLots() {
 const { user } = Route.useRouteContext()
 const search = Route.useSearch()
 const navigate = Route.useNavigate()
 const page = Math.max(1, Math.min(10000, Math.floor(search.page ?? 1)))
 const status = lotStatuses.find(s => s === search.status)
 const { data } = useSuspenseQuery(adminLotsOptions(user.id,page,status))
 const [editor, setEditor] = useState<{ id: string; row?: LotRecord } | null>(null)
 const [saved, setSaved] = useState(false)
 return <main className="container py-10 sm:py-16">
  <Link to="/conta" className="back-link">← Minha conta</Link>
  <div className="mb-7 flex flex-wrap items-center justify-between gap-4"><div><div className="eyebrow"><ClipboardCheck size={18} />EQUIPE · PILOTO</div><h1 className="mt-2 text-3xl font-bold sm:text-4xl">Gestão de lotes</h1><p className="mt-3 text-muted-foreground">Revise os materiais das empresas e cooperativas antes de publicar.</p></div><Button onClick={() => { setSaved(false); setEditor({ id: crypto.randomUUID() }) }}><Plus size={18} />Cadastrar lote real</Button></div>
  <p className="mb-6 rounded-lg border p-4 text-sm text-muted-foreground">Os anúncios recebidos continuam na planilha da equipe. Após conferir as informações com a empresa, cadastre o lote aqui. Rascunhos e lotes encerrados não aparecem no catálogo público.</p>
  {saved && <p role="status" className="mb-5 rounded-md bg-muted p-4">Lote salvo. A situação atual aparece na lista abaixo.</p>}
  {editor && <div className="mb-8"><LotEditor key={editor.id} id={editor.id} {...(editor.row ? { row: editor.row } : {})} materials={data.materials} onClose={() => { setEditor(null); setSaved(true) }} /></div>}
  <div className="mb-5 flex flex-wrap items-center justify-between gap-3"><label className="flex items-center gap-3 text-sm font-medium">Situação<select aria-label="Filtrar situação dos lotes" value={status ?? ''} onChange={e => navigate({ search: { ...(e.target.value ? { status: e.target.value } : {}), page: 1 } })} className="rounded-md border bg-background p-3"><option value="">Todas as situações</option>{lotStatuses.map(s => <option key={s} value={s}>{statusLabels[s]}</option>)}</select></label><span className="text-sm text-muted-foreground">{data.count} lote(s) reais</span></div>
  <div className="grid gap-4">{data.rows.map(row => <article key={row.id} className="flex flex-wrap items-center justify-between gap-4 rounded-xl border p-5"><div className="min-w-0"><span className="category-tag">{statusLabels[row.status]}</span><h2 className="mt-2 break-words text-lg font-bold">{row.title}</h2><p className="break-words text-sm text-muted-foreground">{row.company} · {row.city}, CE · {row.weight_kg} kg{row.recurring ? '/mês' : ''}</p></div><div className="flex flex-wrap gap-2"><Button variant="outline" aria-label={`Revisar ${row.title}`} onClick={() => { setSaved(false); setEditor({ id: row.id, row: { ...row, status: row.status as LotRecord['status'] } }) }}>Revisar lote</Button>{row.status === 'publicado' && <Button asChild><Link to="/lotes/$id" params={{ id: row.id }}>Ver no catálogo</Link></Button>}</div></article>)}{!data.rows.length && <div className="rounded-xl border border-dashed p-10 text-center"><h2 className="text-xl font-bold">Nenhum lote nesta situação.</h2><p className="mt-2 text-muted-foreground">Cadastre seu primeiro lote real para iniciar a revisão do piloto.</p></div>}</div>
  <div className="mt-6 flex items-center justify-between gap-3"><Button variant="outline" disabled={page <= 1} onClick={() => navigate({ search: prev => ({ ...prev, page: page - 1 }) })}>Página anterior</Button><span className="text-sm">Página {page}</span><Button variant="outline" disabled={page * 20 >= data.count} onClick={() => navigate({ search: prev => ({ ...prev, page: page + 1 }) })}>Próxima página</Button></div>
 </main>
}
