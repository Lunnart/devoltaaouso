import { Link, useRouter, type ErrorComponentProps } from '@tanstack/react-router'
import { Button } from '@/components/ui/button'
export function LotRouteError({ reset }: ErrorComponentProps) {
 const router = useRouter()
 return <main className="container py-16"><h1 className="text-2xl font-bold">Não foi possível carregar os lotes.</h1><p className="my-4">Tente novamente. Nenhuma informação será perdida.</p><Button onClick={async () => { await router.invalidate(); reset() }}>Tentar novamente</Button></main>
}
export function LotNotFound() { return <main className="container py-16"><h1 className="text-2xl font-bold">Lote não encontrado ou indisponível.</h1><Button asChild className="mt-5"><Link to="/catalogo">Explorar catálogo</Link></Button></main> }
