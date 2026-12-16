import { queryOptions } from '@tanstack/react-query'
import { getPublicLot, getPublicLots, getAdminLots } from './lots.functions'
import { lots } from './marketplace'
import type { lotStatuses } from './lots'
export const publicLotsOptions = (data = { page: 1, q: '', categoria: '', cidade: '' }) => queryOptions({ queryKey: ['public-lots',data], queryFn: () => getPublicLots({ data }), staleTime: 0 })
export const lotDetailOptions = (id: string) => queryOptions({ queryKey: ['lot-detail',id], queryFn: () => {
 const demo = lots.find(l => l.id === id)
 if (demo) return { ...demo, real: false }
 if (!/^[a-f0-9-]{36}$/i.test(id)) return null
 return getPublicLot({ data: { id } })
}, staleTime: 0 })
export const adminLotsOptions = (userId: string, page: number, status?: typeof lotStatuses[number]) => queryOptions({ queryKey: ['admin-lots',userId,page,status], queryFn: () => getAdminLots({ data: { page, ...(status ? { status } : {}) } }) })
