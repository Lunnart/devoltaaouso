type PriceStatus = {
  price_type: string
  verification_status: string
  valid_from: string
  valid_to: string | null
}

const typeLabels: Record<string, string> = {
  anunciado: 'Preço anunciado',
  media_referencia: 'Média de referência',
  cotacao_confirmada: 'Cotação confirmada',
}

export function priceStatus(price: PriceStatus, now = Date.now()) {
  const start = Date.parse(price.valid_from)
  const end = price.valid_to === null ? null : Date.parse(price.valid_to)
  if (price.verification_status === 'expirado' || (end !== null && (!Number.isFinite(end) || end <= now))) {
    return { label: 'Cotação expirada · confirme com o comprador', pending: true }
  }
  if (!Number.isFinite(start) || start > now) {
    return { label: 'Cotação ainda não vigente', pending: true }
  }
  if (price.verification_status !== 'verificado') {
    return { label: 'Referência estimada · não verificada', pending: true }
  }
  return { label: typeLabels[price.price_type] ?? 'Cotação pendente', pending: false }
}