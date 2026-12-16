import { createFileRoute, Link, notFound } from '@tanstack/react-router'
import { useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, ArrowLeft, MapPin, Weight, Repeat2, Package, Building2, ArrowUpRight, ShieldCheck } from 'lucide-react'
import { lots, formatPrice } from '@/lib/marketplace'
import { ActionDialog, LotCard } from '@/components/marketplace'
import { Button } from '@/components/ui/button'
import { useSuspenseQuery } from '@tanstack/react-query'
import { lotDetailOptions } from '@/lib/lots.queries'
import { LotRouteError, LotNotFound } from '@/components/lot-route-error'

export const Route = createFileRoute('/lotes/$id')({
  loader: async ({ context, params }) => {
    const lot = await context.queryClient.ensureQueryData(lotDetailOptions(params.id))
    if (!lot) throw notFound()
    return lot
  },
  errorComponent: LotRouteError,
  notFoundComponent: LotNotFound,
  head: ({ loaderData: lot }) => {
    const title = `${lot?.title ?? 'Lote não encontrado'} | Circular`
    const description = lot?.description ?? 'Explore os materiais disponíveis na Circular.'
    return {
      meta: [
        { title },
        { name: 'description', content: description },
        { property: 'og:title', content: title },
        { property: 'og:description', content: description },
        { property: 'og:type', content: 'website' },
        { name: 'twitter:card', content: 'summary_large_image' },
      ],
    }
  },
  component: LotDetail,
})

const SWIPE_MIN_PX = 40

function LotDetail() {
  const { id } = Route.useParams()
  const { data: lot } = useSuspenseQuery(lotDetailOptions(id))
  const [contact, setContact] = useState(false)
  const [photo, setPhoto] = useState<string | null>(null)
  const touchStartX = useRef<number | null>(null)

  if (!lot) {
    return (
      <main className="container empty-state">
        <h1>Lote não encontrado</h1>
        <Button asChild><Link to="/catalogo">Explorar catálogo</Link></Button>
      </main>
    )
  }

  const cur = Math.max(0, lot.gallery.indexOf(photo ?? lot.image))
  const go = (d: number) => setPhoto(lot.gallery[(cur + d + lot.gallery.length) % lot.gallery.length] ?? null)
  const hasGallery = lot.gallery.length > 1

  const onTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0]?.clientX ?? null
  }
  const onTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current
    const delta = endX - touchStartX.current
    touchStartX.current = null
    if (Math.abs(delta) < SWIPE_MIN_PX) return
    go(delta < 0 ? 1 : -1)
  }

  const navBtn = {
    position: 'absolute' as const,
    top: '50%',
    transform: 'translateY(-50%)',
    width: 40,
    height: 40,
    borderRadius: 999,
    display: 'grid',
    placeItems: 'center',
    background: 'var(--background)',
    color: 'var(--foreground)',
    border: '1px solid var(--border)',
    opacity: 0.9,
  }

  return (
    <main className="container detail-page">
      <Link className="back-link" to="/catalogo"><ArrowLeft size={16} />Voltar para os resíduos</Link>
      <div className="detail-grid">
        <div>
          <div
            style={{ position: 'relative', touchAction: 'pan-y' }}
            onTouchStart={hasGallery ? onTouchStart : undefined}
            onTouchEnd={hasGallery ? onTouchEnd : undefined}
          >
            <img className="detail-photo" src={photo ?? lot.image} alt={lot.title} width={700} height={600} draggable={false} fetchPriority="high" />
            {hasGallery && (
              <>
                <button type="button" aria-label="Foto anterior" onClick={() => go(-1)} style={{ ...navBtn, left: 10 }}><ChevronLeft size={20} /></button>
                <button type="button" aria-label="Próxima foto" onClick={() => go(1)} style={{ ...navBtn, right: 10 }}><ChevronRight size={20} /></button>
                <span style={{ position: 'absolute', bottom: 10, right: 10, padding: '2px 10px', borderRadius: 999, background: 'var(--background)', color: 'var(--foreground)', fontSize: 13 }}>{cur + 1} / {lot.gallery.length}</span>
              </>
            )}
          </div>
          {hasGallery && (
            <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
              {lot.gallery.map((g, i) => (
                <button key={g} type="button" aria-label={`Ver foto ${i + 1} de ${lot.title}`} onClick={() => setPhoto(g)} style={{ width: 80, height: 80, borderRadius: 8, overflow: 'hidden', border: (photo ?? lot.image) === g ? '2px solid var(--primary)' : '1px solid var(--border)', padding: 0 }}>
                  <img src={g} alt="" width={80} height={80} loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                </button>
              ))}
            </div>
          )}
          <p className="photo-caption">{lot.real ? 'Fotos fornecidas pela empresa · Lote real' : 'Imagem ilustrativa · Anúncio de demonstração'}</p>
        </div>
        <div className="detail-content">
          <span className="category-tag">{lot.category}</span><span className="demo-label">{lot.real ? 'Lote real · Revisado pela equipe' : 'Demonstração'}</span>
          <h1>{lot.title}</h1>
          <p className="detail-location"><MapPin size={17} />{lot.city}, {lot.state} · Localização aproximada</p>
          <div className="detail-facts">
            <div><Weight /><span>Peso estimado<strong>{lot.weight}</strong></span></div>
            <div>{lot.recurring ? <Repeat2 /> : <Package />}<span>Tipo de geração<strong>{lot.recurring ? 'Recorrente' : 'Lote único'}</strong></span></div>
          </div>
          <div className="detail-price"><span>Preço estimado</span><strong>{formatPrice(lot.price)} <small>{lot.unit}</small></strong></div>
          <Button className="h-12 w-full" onClick={() => setContact(true)}>Enviar proposta <ArrowUpRight size={18} /></Button>
          <p className="detail-safety"><ShieldCheck size={16} />Negociação direta, novas possibilidades.</p>
          <div className="generator"><Building2 /><div><strong>{lot.company}</strong><span>{lot.real ? 'Empresa geradora · Dados fornecidos para o piloto' : 'Empresa geradora · Perfil demonstrativo'}</span></div></div>
        </div>
      </div>
      <section className="description-section">
        <h2>Sobre este material</h2>
        <p>{lot.description}</p>
        <p className="demo-note">{lot.real ? 'Lote cadastrado e revisado pela equipe. Isso não constitui certificação ambiental nem garantia de qualidade. Confirme peso, disponibilidade, preço, documentação e retirada diretamente com o gerador.' : 'Dados fictícios para demonstração. Os preços não constituem oferta comercial. Transporte, documentação ambiental e condições de retirada devem ser acordados entre as partes.'}</p>
      </section>
      <section className="related-section">
        <h2>Outros materiais, novas possibilidades</h2>
        <div className="lots-grid">{lots.filter(l => l.id !== id).slice(0, 4).map(l => <LotCard key={l.id} lot={l} />)}</div>
      </section>
      <ActionDialog open={contact} onOpenChange={setContact} lot={lot} />
    </main>
  )
}
