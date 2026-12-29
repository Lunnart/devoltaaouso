import { createFileRoute } from '@tanstack/react-router'

function photoNotFound() {
 return new Response('Foto não encontrada.', {
  status: 404,
  headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' },
 })
}

export const Route = createFileRoute('/api/lot-photos/$lotId/$photoIndex')({
 server: { handlers: { GET: async ({ params }) => {
  const { lotId, photoIndex } = params
  if (!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(lotId) || !/^[0-5]$/.test(photoIndex)) return photoNotFound()
  const { getPublicLotPhoto } = await import('@/lib/lots.server')
  const photo = await getPublicLotPhoto(lotId, Number(photoIndex))
  if (!photo) return photoNotFound()
  return new Response(photo.stream(), { headers: {
   'Content-Type': photo.type || 'image/jpeg',
   'Content-Length': String(photo.size),
   'Cache-Control': 'no-store',
   'X-Content-Type-Options': 'nosniff',
  } })
 } } },
})
