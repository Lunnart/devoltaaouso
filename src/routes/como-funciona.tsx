import { createFileRoute, Link } from '@tanstack/react-router'
import { useState } from 'react'
import { PackagePlus, Handshake, Recycle, ArrowRight, Factory, MapPin, GraduationCap, Leaf, Coins, ShieldCheck } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ActionDialog } from '@/components/marketplace'

export const Route = createFileRoute('/como-funciona')({
  head: () => ({ meta: [
    { title: 'Lucre com a Sustentabilidade — Como funciona | Circular' },
    { name: 'description', content: 'Conheça o modelo de economia circular: empresas, cooperativas, coleta e educação conectadas para devolver materiais ao uso no Ceará.' },
    { property: 'og:title', content: 'Lucre com a Sustentabilidade | Circular' },
    { property: 'og:description', content: 'Menos desperdício, novas oportunidades: conheça o ciclo de fornecimento, coleta e educação e as possibilidades de parceria.' },
    { property: 'og:type', content: 'website' },
    { name: 'twitter:card', content: 'summary_large_image' },
  ] }),
  component: HowItWorks,
})

const steps = [
  { icon: PackagePlus, title: 'O resíduo ganha visibilidade', text: 'A empresa geradora apresenta o material, o volume, a frequência e a localização aproximada.' },
  { icon: Handshake, title: 'A oportunidade encontra alguém', text: 'Recicladores e cooperativas encontram os lotes e enviam propostas. A equipe recebe o contato e acompanha a aproximação entre as partes.' },
  { icon: Recycle, title: 'Um novo ciclo acontece', text: 'As partes combinam valores, transporte e documentação para dar uma nova destinação ao material.' },
]

const comparison = [
  ['Destino dos materiais', 'Extrair, fabricar e descartar.', 'Coletar, separar e reintegrar à produção.'],
  ['Matéria-prima', 'Dependência de novos recursos naturais.', 'Reaproveitamento de materiais e redução de desperdícios.'],
  ['Participação', 'O consumo encerra o ciclo.', 'Empresas, cidadãos e cooperativas participam do novo ciclo.'],
  ['Valor gerado', 'O descarte perde valor e pode gerar custos.', 'O material pode se tornar uma oportunidade de negociação.'],
]

function HowItWorks() {
  const [open, setOpen] = useState(false)
  return <main>
    <section className="page-heading"><div className="container"><div className="eyebrow"><span />ECONOMIA CIRCULAR · LOGÍSTICA REVERSA</div><h1>Lucre com a Sustentabilidade</h1><p>O que antes era desperdício pode voltar à cadeia produtiva.<br />Empresas, recicladores e cooperativas conectados para devolver materiais ao uso.</p></div></section>

    <section className="container py-12"><div className="section-heading"><div><span className="eyebrow">DO DESCARTE AO REAPROVEITAMENTO</span><h2>Uma nova forma de gerar valor.</h2><p>Sustentabilidade e eficiência podem caminhar juntas: menos desperdício, melhor uso dos recursos e novas relações comerciais.</p></div></div>
      <div className="overflow-x-auto"><table className="price-table"><caption className="sr-only">Comparação entre economia linear e economia circular</caption><thead><tr><th>O que muda</th><th>Economia linear</th><th>Economia circular</th></tr></thead><tbody>{comparison.map(([topic, linear, circular]) => <tr key={topic}><th scope="row" className="text-left">{topic}</th><td>{linear}</td><td>{circular}</td></tr>)}</tbody></table></div>
    </section>

    <section className="border-y border-border bg-secondary py-12"><div className="container"><div className="section-heading"><div><span className="eyebrow">O MOTOR CONTÍNUO</span><h2>Fornecimento, coleta e educação.</h2><p>Três frentes que se complementam para manter os materiais em circulação.</p></div></div><div className="grid gap-8 md:grid-cols-3">{[
      { icon: Factory, title: 'Fornecimento', text: 'Materiais recuperados podem abastecer empresas parceiras. Qualidade, disponibilidade e preço são definidos em cada negociação.' },
      { icon: MapPin, title: 'Coleta', text: 'O modelo propõe pontos acessíveis para receber materiais separados, aproximando geradores, cooperativas e recicladores.' },
      { icon: GraduationCap, title: 'Educação', text: 'Orientação sobre separação, consumo consciente e valor dos recicláveis ajuda a transformar conhecimento em participação.' },
    ].map(item => <div key={item.title}><item.icon className="text-primary mb-4" size={30} /><h3 className="text-lg font-semibold mb-3">{item.title}</h3><p className="text-sm leading-7 text-muted-foreground">{item.text}</p></div>)}</div></div></section>

    <section className="container py-12"><div className="section-heading"><div><span className="eyebrow">NO MARKETPLACE</span><h2>Como uma conexão começa.</h2><p>Os lotes atuais são fictícios e demonstrativos. Os formulários encaminham seu interesse à equipe.</p></div></div><div className="how-steps">{steps.map((step, i) => <div className="how-step" key={step.title}><span className="step-number">0{i + 1}</span><step.icon size={34} /><h2>{step.title}</h2><p>{step.text}</p></div>)}</div></section>

    <section className="border-y border-border py-12"><div className="container"><div className="section-heading"><div><span className="eyebrow">PARCERIAS COM PROPÓSITO</span><h2>Benefícios para quem fecha o ciclo.</h2></div></div><div className="grid gap-8 md:grid-cols-3">{[
      { icon: Coins, title: 'Eficiência e oportunidades', text: 'A compra de materiais recuperados pode reduzir custos. A comercialização de resíduos pode gerar receita, conforme volume, qualidade e condições comerciais.' },
      { icon: Leaf, title: 'Menor impacto ambiental', text: 'Reutilizar e reciclar contribui para reduzir o descarte e a demanda por recursos naturais. Os resultados precisam ser medidos em cada operação.' },
      { icon: ShieldCheck, title: 'Compromisso com responsabilidade', text: 'Parcerias e documentação adequada podem apoiar práticas ESG e a logística reversa, respeitando as exigências aplicáveis a cada material.' },
    ].map(item => <div key={item.title}><item.icon className="text-primary mb-4" size={30} /><h3 className="text-lg font-semibold mb-3">{item.title}</h3><p className="text-sm leading-7 text-muted-foreground">{item.text}</p></div>)}</div><p className="mt-8 text-sm leading-7 text-muted-foreground">Não há promessa de lucro, desconto fixo ou remuneração garantida. Consulte as referências disponíveis e confirme as condições com o comprador.</p><Button asChild variant="link" className="mt-3 px-0"><Link to="/precos">Consultar preços de referência <ArrowRight size={17} /></Link></Button></div></section>

    <section className="container py-12"><div className="grid gap-10 md:grid-cols-2"><div><span className="eyebrow">PONTOS DE COLETA · MODELO PROPOSTO</span><h2 className="text-2xl font-semibold my-4">Perto de quem participa.</h2><p className="text-sm leading-7 text-muted-foreground">Escolas, shoppings e áreas de grande circulação são possibilidades para futuras parcerias de coleta no Ceará. A implantação depende de parceiros, estrutura e autorização; estes locais não são pontos de atendimento confirmados.</p></div><div><span className="eyebrow">CONHECIMENTO → ATITUDE → MUDANÇA</span><h2 className="text-2xl font-semibold my-4">Uma cultura de reaproveitamento.</h2><p className="text-sm leading-7 text-muted-foreground">Separar corretamente, manter materiais limpos e conhecer sua destinação são passos para uma participação contínua. A eventual remuneração depende da aceitação do material e da negociação, não apenas da entrega.</p><Button asChild variant="link" className="mt-3 px-0"><Link to="/duvidas">Tirar dúvidas sobre os materiais <ArrowRight size={17} /></Link></Button></div></div></section>

    <section className="border-t border-border bg-secondary py-12" aria-labelledby="protocolo-hubs"><div className="container"><div className="section-heading"><div><span className="eyebrow">PROTOCOLO OPERACIONAL DOS HUBS</span><h2 id="protocolo-hubs">Mais qualidade no lote. Menos volume no frete.</h2><p>Triagem preliminar e pré-compactação orientam a preparação dos materiais antes do transporte interurbano ou industrial.</p></div></div><div className="grid gap-8 md:grid-cols-3">
      <div><ShieldCheck className="text-primary mb-4" size={30} /><h3 className="text-lg font-semibold mb-3">1. Triagem preliminar</h3><p className="text-sm leading-7 text-muted-foreground">Inspecionar os materiais na chegada, separar por tipo e isolar lotes com resíduos orgânicos, líquidos ou rejeitos. Latas e garrafas PET devem estar vazias, limpas e secas, sem contaminar os lotes aprovados.</p></div>
      <div><PackagePlus className="text-primary mb-4" size={30} /><h3 className="text-lg font-semibold mb-3">2. Pré-compactação de latas e PET</h3><p className="text-sm leading-7 text-muted-foreground">Após a triagem, pré-compactar latas de alumínio e garrafas PET para reduzir o espaço ocupado na carga. Usar equipamento adequado, com operação por pessoal capacitado. Baterias, pilhas e vidro não entram nessa compactação.</p></div>
      <div><Factory className="text-primary mb-4" size={30} /><h3 className="text-lg font-semibold mb-3">3. Armazenamento e expedição</h3><p className="text-sm leading-7 text-muted-foreground">Identificar os fardos, manter em área coberta e seca e conferir o peso antes da expedição. Registrar destino e custo do frete por quilo para avaliar a eficiência. Sem estrutura segura, preparar o material em parceiro habilitado antes do transporte.</p></div>
    </div><p className="mt-8 text-sm leading-7 text-muted-foreground">Diretrizes operacionais: não representam certificação dos lotes demonstrativos nem economia garantida. Os critérios de aceitação e o acondicionamento devem ser validados com a equipe técnica, o comprador e o transportador.</p></div></section>

    <section className="join-section"><div className="container join-inner"><div><span className="eyebrow">CADA CONEXÃO CONTA</span><h2>Faça parte do próximo ciclo.</h2><p className="text-sm leading-7 text-muted-foreground mt-3">Apresente seu material ou seu interesse em uma parceria à equipe Circular.</p></div><div className="join-actions"><Button asChild><Link to="/catalogo">Encontrar resíduos <ArrowRight /></Link></Button><Button variant="outline" onClick={() => setOpen(true)}>Anunciar ou propor parceria</Button></div></div></section>
    <ActionDialog open={open} onOpenChange={setOpen} />
  </main>
}