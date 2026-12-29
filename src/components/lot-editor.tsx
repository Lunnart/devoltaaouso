import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useServerFn } from '@tanstack/react-start'
import { supabase } from '@/integrations/supabase/client'
import { saveLot } from '@/lib/lots.functions'
import { lotSchema, statusLabels, type LotRecord, type MaterialOption, type LotInput } from '@/lib/lots'
import { Button } from '@/components/ui/button'

export function LotEditor({ id, row, materials, onClose }: { id: string; row?: LotRecord; materials: MaterialOption[]; onClose: () => void }) {
 const [paths, setPaths] = useState(row?.photo_paths ?? [])
 const [error, setError] = useState('')
 const [uploading, setUploading] = useState(false)
 const qc = useQueryClient()
 const save = useServerFn(saveLot)
 const mutation = useMutation({ mutationFn: save, onSuccess: async () => {
  await Promise.all([qc.invalidateQueries({ queryKey: ['admin-lots'] }), qc.invalidateQueries({ queryKey: ['public-lots'] }), qc.invalidateQueries({ queryKey: ['lot-detail', id] })])
  onClose()
 }, onError: () => setError('Não foi possível salvar. Confira as fotos, o material e os itens de revisão.') })
 const photos = useQuery({ queryKey: ['admin-lot-photos',id,paths], queryFn: async () => {
  const { data, error } = await supabase.storage.from('lot-photos').createSignedUrls(paths,300)
  if (error) throw error
  return data ?? []
 }, enabled: paths.length > 0 })
 async function upload(files: FileList | null) {
  if (!files) return
  const selected = Array.from(files)
  if (paths.length + selected.length > 6) { setError('Adicione no máximo seis fotos.'); return }
  if (selected.some(f => !['image/jpeg','image/png','image/webp'].includes(f.type) || f.size > 5 * 1024 * 1024)) { setError('Use JPG, PNG ou WebP de até 5 MB.'); return }
  setUploading(true); setError('')
  const added: string[] = []
  try {
   for (const file of selected) {
    const ext = file.type === 'image/jpeg' ? 'jpg' : file.type === 'image/png' ? 'png' : 'webp'
    const path = `${id}/${crypto.randomUUID()}.${ext}`
    const { error } = await supabase.storage.from('lot-photos').upload(path,file, { contentType: file.type, upsert: false })
    if (error) throw error
    added.push(path)
   }
  } catch { setError('Não foi possível enviar todas as fotos. Tente novamente.') }
  finally { setPaths(prev => [...prev,...added]); setUploading(false) }
 }
 function submit(e: FormEvent<HTMLFormElement>) {
  e.preventDefault(); setError('')
  const f = new FormData(e.currentTarget)
  const get = (k: string) => String(f.get(k) ?? '')
  const button = (e.nativeEvent as SubmitEvent).submitter
  const status = button instanceof HTMLButtonElement ? button.value : row?.status ?? 'rascunho'
  const input = { id, material_id: get('material_id'), title: get('title'), company: get('company'), city: get('city'), weight_kg: get('weight_kg'), recurring: f.get('recurring') === 'on', description: get('description'), photo_paths: paths, triage_confirmed: f.get('triage_confirmed') === 'on', logistics_confirmed: f.get('logistics_confirmed') === 'on', publication_authorized: f.get('publication_authorized') === 'on', status } as LotInput
  const parsed = lotSchema.safeParse(input)
  if (!parsed.success) { setError(parsed.error.issues[0]?.message ?? 'Confira os campos.'); return }
  mutation.mutate({ data: input })
 }
 const busy = uploading || mutation.isPending
 return <section className="rounded-xl border bg-background p-5 sm:p-8" aria-label="Cadastro do lote">
  <div className="mb-6 flex flex-wrap items-center justify-between gap-3"><div><span className="eyebrow">CADASTRO E REVISÃO</span><h2 className="text-2xl font-bold">{row ? 'Revisar lote' : 'Novo lote real'}</h2>{row && <p className="text-sm text-muted-foreground">Situação atual: {statusLabels[row.status]}</p>}</div><Button variant="outline" onClick={onClose} disabled={busy}>Fechar cadastro</Button></div>
  <form onSubmit={submit} className="grid gap-5">
   <div className="grid gap-5 sm:grid-cols-2">
    <label className="grid gap-2 text-sm font-medium">Título do lote<input name="title" required minLength={3} maxLength={100} defaultValue={row?.title} className="rounded-md border bg-background p-3" /></label>
    <label className="grid gap-2 text-sm font-medium">Material autorizado<select name="material_id" required defaultValue={row?.material_id ?? ''} className="rounded-md border bg-background p-3"><option value="" disabled>Selecione o material</option>{materials.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}</select></label>
    <label className="grid gap-2 text-sm font-medium">Empresa ou cooperativa geradora<input name="company" required minLength={2} maxLength={120} defaultValue={row?.company} className="rounded-md border bg-background p-3" /></label>
    <label className="grid gap-2 text-sm font-medium">Cidade no Ceará<input name="city" required minLength={2} maxLength={80} defaultValue={row?.city ?? 'Fortaleza'} className="rounded-md border bg-background p-3" /></label>
    <label className="grid gap-2 text-sm font-medium">Peso estimado (kg)<input name="weight_kg" inputMode="decimal" required placeholder="Ex.: 1500,500" defaultValue={row?.weight_kg} className="rounded-md border bg-background p-3" /><span className="text-xs font-normal text-muted-foreground">Até três casas decimais. Para geração recorrente, informe kg/mês.</span></label>
    <label className="flex items-center gap-3 text-sm"><input type="checkbox" name="recurring" defaultChecked={row?.recurring} />Geração recorrente mensal</label>
   </div>
   <label className="grid gap-2 text-sm font-medium">Descrição e condições de retirada<textarea name="description" required minLength={10} maxLength={3000} rows={5} defaultValue={row?.description} placeholder="Origem, separação, limpeza, armazenamento, preparação e retirada. Não inclua dados pessoais." className="rounded-md border bg-background p-3" /></label>
   <fieldset className="grid gap-3"><legend className="mb-2 font-semibold">Fotos reais do material</legend><p className="text-sm text-muted-foreground">Até seis fotos (JPG, PNG ou WebP, 5 MB cada). Sem pessoas, documentos ou informações privadas. A primeira será a capa.</p>
    <input type="file" aria-label="Adicionar fotos reais" multiple accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={e => { void upload(e.target.files); e.target.value = '' }} className="max-w-full text-sm" />
    {uploading && <p role="status">Enviando fotos…</p>}
    <div className="flex flex-wrap gap-3">{paths.map((path,i) => <div key={path} className="w-28"><img src={photos.data?.find(p => p.path === path)?.signedUrl ?? undefined} alt={`Foto ${i + 1} do lote`} width={112} height={112} className="aspect-square rounded-md object-cover" /><Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => setPaths(prev => prev.filter(p => p !== path))} aria-label={`Retirar foto ${i + 1}`}>Retirar foto {i + 1}</Button></div>)}</div>
   </fieldset>
   <fieldset className="grid gap-4 rounded-lg bg-muted p-5"><legend className="font-semibold">Revisão obrigatória antes de publicar</legend>
    <label className="flex items-start gap-3 text-sm"><input className="mt-1" type="checkbox" name="triage_confirmed" defaultChecked={row?.triage_confirmed} />A equipe conferiu o material, a origem e a triagem preliminar contra contaminação. Vidro não inclui cacos.</label>
    <label className="flex items-start gap-3 text-sm"><input className="mt-1" type="checkbox" name="logistics_confirmed" defaultChecked={row?.logistics_confirmed} />Retirada e preparação foram alinhadas; latas e PET terão pré-compactação segura antes do transporte aplicável, conforme o protocolo.</label>
    <label className="flex items-start gap-3 text-sm"><input className="mt-1" type="checkbox" name="publication_authorized" defaultChecked={row?.publication_authorized} />A empresa autorizou a divulgação pública dos dados e fotos deste lote, e a equipe concluiu a revisão.</label>
   </fieldset>
   <p className="text-sm text-muted-foreground">Preço a combinar com o gerador. A revisão da equipe não é certificação ambiental, inspeção independente ou garantia de qualidade.</p>
   {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
   <div className="flex flex-wrap gap-3"><Button type="submit" value={row?.status ?? 'rascunho'} disabled={busy}>{mutation.isPending ? 'Salvando…' : row ? 'Salvar alterações' : 'Salvar rascunho'}</Button><Button type="submit" value="em_revisao" variant="outline" disabled={busy}>Enviar para revisão</Button><Button type="submit" value="publicado" disabled={busy}>Publicar no catálogo</Button>{row && <><Button type="submit" value="rascunho" variant="outline" disabled={busy}>Voltar para rascunho</Button><Button type="submit" value="encerrado" variant="outline" disabled={busy}>Encerrar lote</Button></>}</div>
  </form>
 </section>
}
