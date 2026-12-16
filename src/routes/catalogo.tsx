import { createFileRoute } from '@tanstack/react-router'
import { useSuspenseQuery } from '@tanstack/react-query'
import { Search, SlidersHorizontal, X, MapPin, PackageSearch } from 'lucide-react'
import { categories, cities, filterLots } from '@/lib/marketplace'
import { publicLotsOptions } from '@/lib/lots.queries'
import { LotCard } from '@/components/marketplace'
import { LotRouteError, LotNotFound } from '@/components/lot-route-error'
import { Button } from '@/components/ui/button'

export const Route = createFileRoute('/catalogo')({
 validateSearch: (s: Record<string, unknown>): { categoria?: string; cidade?: string; q?: string; page?: number; sort?: string } => ({ ...(typeof s['categoria'] === 'string' ? { categoria: s['categoria'] } : {}), ...(typeof s['cidade'] === 'string' ? { cidade: s['cidade'] } : {}), ...(typeof s['q'] === 'string' ? { q: s['q'] } : {}), ...(typeof s['page'] === 'number' ? { page: s['page'] } : {}), ...(typeof s['sort'] === 'string' ? { sort: s['sort'] } : {}) }),
 loaderDeps: ({ search }) => ({ page: Math.max(1, Math.min(10000, Math.floor(search.page ?? 1))), q: (search.q ?? '').slice(0,100), categoria: (search.categoria ?? '').slice(0,80), cidade: (search.cidade ?? '').slice(0,80) }),
 loader: ({ context, deps }) => context.queryClient.ensureQueryData(publicLotsOptions(deps)),
 head: () => ({ meta: [{ title: 'Explorar resíduos | Circular' }, { name: 'description', content: 'Encontre lotes de materiais recicláveis no Ceará. Filtre por material e cidade e descubra novas oportunidades circulares.' }, { property: 'og:title', content: 'Catálogo de resíduos | Circular' }, { property: 'og:description', content: 'Explore lotes reais publicados pela equipe e exemplos demonstrativos.' }, { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary_large_image' }] }),
 errorComponent: LotRouteError, notFoundComponent: LotNotFound,
 component: Catalog,
})
function Catalog() {
 const search = Route.useSearch()
 const navigate = Route.useNavigate()
 const page = Math.max(1, Math.min(10000, Math.floor(search.page ?? 1)))
 const filters = { page, q: (search.q ?? '').slice(0,100), categoria: (search.categoria ?? '').slice(0,80), cidade: (search.cidade ?? '').slice(0,80) }
 const { data } = useSuspenseQuery(publicLotsOptions(filters))
 const demos = page === 1 ? filterLots(filters.q,filters.categoria,filters.cidade) : []
 const filtered = [...data.lots,...demos]
 const results = search.sort === 'price' ? [...filtered].sort((a,b) => (a.price ?? Infinity) - (b.price ?? Infinity)) : filtered
 function clear() { void navigate({ search: {} }) }
 return <main><section className="page-heading"><div className="container"><div className="eyebrow"><span />OPORTUNIDADES CIRCULARES</div><h1>O próximo ciclo começa aqui.</h1><p>Encontre o material certo. Conecte-se a quem gera. Transforme possibilidades.</p></div></section><section className="container catalog-section">
  <div className="catalog-filters"><div className="search-field"><Search size={20} /><input aria-label="Buscar resíduos" maxLength={100} placeholder="Qual resíduo você procura?" value={filters.q} onChange={e => navigate({ search: prev => ({ ...prev, q: e.target.value, page: 1 }), replace: true })} /></div><label className="select-field"><SlidersHorizontal size={17} /><select aria-label="Categoria" value={filters.categoria} onChange={e => navigate({ search: prev => ({ ...prev, categoria: e.target.value, page: 1 }) })}><option value="">Todas as categorias</option>{categories.map(c => <option key={c}>{c}</option>)}</select></label><label className="select-field"><MapPin size={17} /><input aria-label="Cidade" placeholder="Todas as cidades (CE)" list="cidades-catalogo" value={filters.cidade} maxLength={80} onChange={e => navigate({ search: prev => ({ ...prev, cidade: e.target.value, page: 1 }), replace: true })} /><datalist id="cidades-catalogo">{cities.map(c => <option key={c} value={c} />)}</datalist></label></div>
  <div className="results-toolbar"><p><strong>{data.count} lote(s) reais</strong> publicados{demos.length > 0 && <span className="demo-label">+ {demos.length} demonstrativos</span>}</p><label>Ordenar por <select aria-label="Ordenar lotes" value={search.sort ?? 'recent'} onChange={e => navigate({ search: prev => ({ ...prev, sort: e.target.value }) })}><option value="recent">Mais recentes</option><option value="price">Menor preço</option></select></label></div>
  {(filters.categoria || filters.cidade || filters.q) && <div className="active-filters"><Button variant="ghost" size="sm" onClick={clear}><X size={14} />Limpar filtros</Button></div>}
  {results.length ? <div className="lots-grid catalog-grid">{results.map(lot => <LotCard key={lot.id} lot={lot} />)}</div> : <div className="empty-state"><PackageSearch size={42} /><h2>Ainda não encontramos esse material.</h2><p>Tente outra busca, categoria ou localização.</p><Button variant="outline" onClick={clear}>Limpar filtros</Button></div>}
  {(page > 1 || data.count > 24) && <div className="mt-6 flex items-center justify-between gap-3"><Button variant="outline" disabled={page <= 1} onClick={() => navigate({ search: prev => ({ ...prev, page: page - 1 }) })}>Página anterior</Button><span>Página {page}</span><Button variant="outline" disabled={page * 24 >= data.count} onClick={() => navigate({ search: prev => ({ ...prev, page: page + 1 }) })}>Próxima página</Button></div>}
  <p className="catalog-disclaimer">Lotes reais publicados pela equipe e exemplos identificados como demonstrativos. A revisão não é certificação. Preços, disponibilidade, frete e retirada devem ser confirmados entre as partes.</p>
 </section></main>
}
