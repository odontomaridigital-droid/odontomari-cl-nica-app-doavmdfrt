import React, { useMemo, useRef, useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { ItemOrcamento, Procedimento } from '@/types'
import { formatCurrency, formatValorInput, parseValorInput } from '@/lib/formatters'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { SeletorProcedimento } from '@/components/orcamentos/SeletorProcedimento'
import { AutocompleteProcedimento } from '@/components/busca/AutocompleteProcedimento'
import { NOMES_CATEGORIA_PROCEDIMENTO } from '@/services/clinica'
import { CruzFacesDente } from '@/components/orcamentos/CruzFacesDente'
import { ehFDIValido, qtdFaces } from '@/lib/facesDente'
import type { FaceDente } from '@/lib/odontograma'

/**
 * ItensPlanejamentoEditor — a lista de procedimentos de um planejamento, num
 * só lugar para as três telas que montam planejamento: a lista de
 * Planejamentos, a ficha do paciente e a edição de um planejamento aberto.
 *
 * Por que um componente (11/12/2026)
 * ----------------------------------
 * Antes cada tela tinha a SUA cópia da lista de itens. Qualquer regra nova
 * (o aviso de texto livre, por exemplo) teria de ser escrita três vezes — e
 * ficaria diferente em alguma delas, que é como o campo de procedimento
 * acabou gravando "teste" com R$ 0,00 sem vínculo com o catálogo.
 *
 * CATÁLOGO É O CAMINHO PRINCIPAL
 * ------------------------------
 * - O botão "Buscar procedimento" abre o catálogo com busca e preenche nome,
 *   valor e o VÍNCULO (`procedimento_id`).
 * - Quem digita o nome à mão continua podendo, mas o vínculo é APAGADO no
 *   primeiro caractere digitado: um item editado não pode continuar dizendo
 *   que é o procedimento do catálogo X. A linha avisa "texto livre" e quem
 *   salva é avisado antes (useAvisoProcedimentoLivre).
 *
 * PLANEJAR NO DENTE (12/12/2026) — slot `topo`
 * --------------------------------------------
 * O diálogo de novo planejamento passa um ReactNode que entra ACIMA da lista
 * de itens: o odontograma do "planejar no dente". Editor continua igual nas
 * outras telas (edição/detalhe) — quem não passa `topo` não vê nada novo.
 *
 * FACES (mig 0099): quando o item tem vínculo com um procedimento que
 * `exige_faces` e o dente é FDI válido (11–48, 51–85), a cruz de faces
 * aparece DEBAIXO da linha do item. Texto livre/"região" nunca abre a cruz.
 * Antigo sem faces continua exibindo só o dente (tipos opcionais).
 */
interface Props {
  itens: ItemOrcamento[]
  onChange: (itens: ItemOrcamento[]) => void
  procedimentos: Procedimento[]
  /** Mostra o total do planejamento abaixo da lista (padrão: sim) */
  mostrarTotal?: boolean
  /** Esconde os botões de incluir/remover (planejamento fechado) */
  somenteLeitura?: boolean
  /** Conteúdo acima da lista de itens (odontograma do "planejar no dente") */
  topo?: React.ReactNode
}

/** Campos faltantes de um item, para o aviso vermelho embaixo de cada campo. */
type ErrosItem = { procedimento?: string; dente?: string; faces?: string }

export const ItensPlanejamentoEditor: React.FC<Props> = ({
  itens,
  onChange,
  procedimentos,
  mostrarTotal = true,
  somenteLeitura = false,
  topo,
}) => {
  // Texto cru do campo de valor enquanto a pessoa digita: formatar a cada
  // tecla embaralha o cursor, então o campo só é reformatado ao sair dele.
  const [valorTexto, setValorTexto] = useState<Record<number, string>>({})
  // Validação por item (Tarefa 1): só o item que o usuário tenta avançar ganha aviso.
  const [erros, setErros] = useState<Record<number, ErrosItem>>({})

  const total = itens.reduce((acc, curr) => acc + (Number(curr.valor) || 0), 0)

  const alterar = (index: number, campos: Partial<ItemOrcamento>) => {
    onChange(itens.map((it, i) => (i === index ? { ...it, ...campos } : it)))
    setErros((prev) => {
      if (!prev[index]) return prev
      const next = { ...prev }
      delete next[index]
      return next
    })
  }

  /** Campos que faltam num item antes de ele entrar na lista. */
  const faltasDoItem = (item: ItemOrcamento): ErrosItem => {
    const e: ErrosItem = {}
    if (!item.procedimento.trim()) e.procedimento = 'Informe o procedimento.'
    if (!(item.dente || '').trim()) e.dente = 'Informe o dente.'
    const proc = item.procedimento_id
      ? procedimentos.find((p) => p.id === item.procedimento_id)
      : undefined
    if (proc?.exige_faces && !item.faces?.length && !item.cervical) {
      e.faces = 'Marque as faces do dente.'
    }
    return e
  }

  // Foco direto na Descrição do item novo (pedido da usuária, 12/2026): a
  // nova linha entra no fim da lista, então o índice dela é itens.length.
  // O input da Descrição é o PRIMEIRO <input> do cartão do item — buscado no
  // DOM (e não por ref em estado: ref callback inline + setState volta a
  // rodar a cada commit e vira loop de render).
  const areaItensRef = useRef<HTMLDivElement>(null)
  const focarDescricao = () => {
    // O item novo só existe DEPOIS do re-render (onChange é prop do pai):
    // sem o requestAnimationFrame a linha ainda não está no DOM.
    requestAnimationFrame(() => {
      const cartoes = areaItensRef.current?.querySelectorAll('[data-item-planejamento]')
      const ultimo = cartoes?.[cartoes.length - 1]
      ultimo?.querySelector<HTMLInputElement>('input')?.focus()
    })
  }

  const incluir = () => {
    // Validação por item: o último item precisa estar completo para avançar.
    const ultimo = itens.length - 1
    const faltas = ultimo >= 0 ? faltasDoItem(itens[ultimo]) : {}
    if (Object.keys(faltas).length > 0) {
      setErros({ [ultimo]: faltas })
      return
    }
    onChange([...itens, { procedimento: '', valor: 0, dente: '' }])
    focarDescricao()
    setValorTexto({})
    setErros({})
  }

  const remover = (index: number) => {
    // Um planejamento sem item nenhum não existe: a última linha fica.
    if (itens.length === 1) {
      onChange([{ procedimento: '', valor: 0, dente: '' }])
      setValorTexto({})
      return
    }
    onChange(itens.filter((_, i) => i !== index))
    setValorTexto({})
  }

  /** Escolher do catálogo: nome, valor e VÍNCULO entram juntos. */
  const escolherDoCatalogo = (index: number, procedimentoId: string) => {
    const escolhido = procedimentos.find((p) => p.id === procedimentoId)
    if (!escolhido) return
    alterar(index, {
      procedimento: escolhido.nome,
      valor: escolhido.valor || 0,
      procedimento_id: escolhido.id,
    })
    setValorTexto((prev) => {
      const next = { ...prev }
      delete next[index]
      return next
    })
  }

  /** Digitar o nome: o vínculo com o catálogo deixa de valer. */
  const digitarNome = (index: number, texto: string) => {
    const anterior = itens[index]
    const campos: Partial<ItemOrcamento> = { procedimento: texto }
    if (anterior?.procedimento_id && texto !== anterior.procedimento) {
      campos.procedimento_id = ''
    }
    alterar(index, campos)
  }

  /** Trocar as faces de um item: recalcula a contagem (cervical não soma). */
  const mudarFaces = (
    index: number,
    novas: { faces: FaceDente[]; cervical: boolean; classeBlack: string },
  ) => {
    alterar(index, {
      faces: novas.faces,
      cervical: novas.cervical,
      classe_black: novas.classeBlack,
      qtd_faces: qtdFaces(novas.faces, novas.cervical),
    })
  }

  /** A cruz abre só para item do catálogo com exige_faces e dente FDI válido. */
  const procedimentoDoItem = (item: ItemOrcamento) =>
    item.procedimento_id ? procedimentos.find((p) => p.id === item.procedimento_id) : undefined

  // Sugestões do campo Descrição: as opções do catálogo com categoria e valor
  // na linha secundária — o mesmo conteúdo que o botão "Buscar procedimento"
  // mostra, para os dois caminhos serem iguais de informação.
  const opcoesDescricao = useMemo(
    () =>
      procedimentos.map((p) => ({
        id: p.id,
        nome: p.nome,
        detalhe: [
          p.categoria ? NOMES_CATEGORIA_PROCEDIMENTO[p.categoria] || p.categoria : '',
          formatCurrency(p.valor || 0),
        ]
          .filter(Boolean)
          .join(' · '),
      })),
    [procedimentos],
  )

  return (
    <div className="space-y-2">
      {topo}

      <div className="flex items-center justify-between gap-2 flex-wrap">
        <Label className="text-xs font-semibold uppercase tracking-wider text-slate-700">
          Procedimentos &amp; Itens do Planejamento
        </Label>
        {!somenteLeitura && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            data-itens="adicionar"
            className="text-xs h-7 text-marca-vermelho-escuro border-marca-vermelho/40"
            onClick={incluir}
          >
            <Plus className="w-3 h-3 mr-1" /> Adicionar Procedimento
          </Button>
        )}
      </div>

      <div ref={areaItensRef} className="space-y-2 max-h-64 overflow-y-auto pr-1">
        {itens.map((item, index) => {
          const livre = item.procedimento.trim() !== '' && !item.procedimento_id
          const proc = procedimentoDoItem(item)
          const denteNum = Number((item.dente || '').trim())
          const mostrarCruz = !!(
            proc?.exige_faces &&
            Number.isInteger(denteNum) &&
            ehFDIValido(denteNum) &&
            (item.dente || '').trim() === String(denteNum)
          )
          return (
            <div
              key={index}
              data-item-planejamento={index}
              className={
                'p-3 bg-slate-50 border rounded-lg space-y-2 ' +
                (livre ? 'border-amber-300' : 'border-slate-200')
              }
            >
              <div className="flex items-center justify-between gap-2 text-xs font-medium text-slate-600">
                <span>Item #{index + 1}</span>
                <div className="flex items-center gap-2">
                  {/* Caminho principal: o catálogo, com busca */}
                  {!somenteLeitura && (
                    <SeletorProcedimento
                      procedimentos={procedimentos}
                      formatarValor={(v) => formatCurrency(v)}
                      onEscolher={(id) => escolherDoCatalogo(index, id)}
                    />
                  )}
                  {!somenteLeitura && (
                    <button
                      type="button"
                      onClick={() => remover(index)}
                      className="text-slate-400 hover:text-red-500"
                      title="Remover item"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                <div className="sm:col-span-6">
                  {somenteLeitura ? (
                    /* Leitura: texto puro, sem lista de sugestões */
                    <Input
                      placeholder="Descrição do procedimento"
                      value={item.procedimento}
                      readOnly
                      className="bg-white text-xs h-8"
                    />
                  ) : (
                    <AutocompleteProcedimento
                      id={`item-planejamento-descricao-${index}`}
                      valor={item.procedimento}
                      onChange={(texto) => digitarNome(index, texto)}
                      aoEscolher={(opcao) => escolherDoCatalogo(index, opcao.id)}
                      opcoes={opcoesDescricao}
                      placeholder="Descrição do procedimento"
                      className="[&_input]:bg-white [&_input]:text-xs [&_input]:h-8"
                      required
                    />
                  )}
                </div>
                <div className="sm:col-span-3">
                  <Input
                    placeholder="Dente / Região (ex 16)"
                    value={item.dente || ''}
                    onChange={(e) => alterar(index, { dente: e.target.value })}
                    aria-invalid={!!erros[index]?.dente}
                    className="bg-white text-xs h-8"
                    readOnly={somenteLeitura}
                  />
                </div>
                <div className="sm:col-span-3">
                  <Input
                    inputMode="decimal"
                    placeholder="0,00"
                    value={
                      valorTexto[index] !== undefined
                        ? valorTexto[index]
                        : item.valor
                          ? formatValorInput(item.valor)
                          : ''
                    }
                    onFocus={() =>
                      setValorTexto((prev) => ({
                        ...prev,
                        [index]: item.valor ? formatValorInput(item.valor) : '',
                      }))
                    }
                    onChange={(e) => {
                      const texto = e.target.value
                      setValorTexto((prev) => ({ ...prev, [index]: texto }))
                      alterar(index, { valor: parseValorInput(texto) })
                    }}
                    onBlur={() =>
                      setValorTexto((prev) => {
                        const next = { ...prev }
                        delete next[index]
                        return next
                      })
                    }
                    className="bg-white text-xs h-8 text-right"
                    required
                    readOnly={somenteLeitura}
                  />
                </div>
              </div>

              {erros[index]?.procedimento && (
                <p data-erro-item="procedimento" className="text-[11px] text-red-600">
                  {erros[index].procedimento}
                </p>
              )}
              {erros[index]?.dente && (
                <p data-erro-item="dente" className="text-[11px] text-red-600">
                  {erros[index].dente}
                </p>
              )}

              {/* Cruz de faces: procedimento do catálogo com exige_faces + dente FDI válido */}
              {mostrarCruz && proc && (
                <CruzFacesDente
                  dente={denteNum}
                  faces={item.faces || []}
                  cervical={!!item.cervical}
                  classeBlack={item.classe_black || ''}
                  desabilitado={somenteLeitura}
                  onChange={(novas) => mudarFaces(index, novas)}
                />
              )}
              {erros[index]?.faces && (
                <p data-erro-item="faces" className="text-[11px] text-red-600">
                  {erros[index].faces}
                </p>
              )}

              {/* O aviso que faltava: item sem vínculo com o catálogo */}
              {livre && (
                <p data-item="texto-livre" className="text-[11px] text-amber-800">
                  Texto livre — este item <strong>não está vinculado ao catálogo</strong>. Use
                  &quot;Buscar procedimento&quot; para escolher o procedimento certo e o valor dele.
                </p>
              )}
            </div>
          )
        })}
      </div>

      {/* Item 3 (12/2026): repetir a inclusão sem voltar ao cabeçalho. Abaixo
          da lista, só quando existe ao menos 1 item; estilo discreto para não
          competir com o botão do cabeçalho nem com o Salvar do diálogo. */}
      {!somenteLeitura && itens.length > 0 && (
        <div className="flex justify-center">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            data-itens="adicionar-outro"
            className="text-xs h-7 text-marca-vermelho-escuro hover:bg-marca-vermelho-claro/60"
            onClick={incluir}
          >
            <Plus className="w-3 h-3 mr-1" /> Adicionar outro procedimento
          </Button>
        </div>
      )}

      {mostrarTotal && (
        <div className="p-3 bg-marca-vermelho-claro/70 border border-marca-vermelho/30 rounded-lg flex items-center justify-between">
          <span className="text-xs font-semibold text-marca-vermelho-escuro">
            Valor Total do Planejamento:
          </span>
          <span data-itens="total" className="text-base font-bold text-marca-vermelho">
            {formatCurrency(total)}
          </span>
        </div>
      )}
    </div>
  )
}
