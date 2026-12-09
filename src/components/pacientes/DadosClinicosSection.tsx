import React, { useState, useEffect, useRef } from 'react'
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Checkbox } from '@/components/ui/checkbox'
import { Button } from '@/components/ui/button'
import { conveniosService, pacientesService } from '@/services/clinica'
import { Convenio, Paciente } from '@/types'

/**
 * Seção recolhível "Convênio e dados clínicos" do cadastro de paciente
 * (especificação acordada com a usuária). Fechada por padrão: o cadastro
 * rápido (nome + telefone) continua levando menos de 1 minuto.
 *
 * 5 blocos:
 *  1. Convênio — só quando "Possui convênio" está marcado;
 *  2. Responsável — só quando "Menor de idade" está marcado (obrigatório);
 *  3. Documentos — sempre dentro da seção;
 *  4. Recibo — só quando "quem paga não é o paciente" está marcado;
 *  5. Contato adicional — fixo, emergência e quem indicou (vínculo com outro
 *     paciente da base, nunca texto solto).
 *
 * Regra importante (cuidado nº 1 da especificação): ao DESMARCAR um
 * condicional, os campos do bloco são LIMPOS — nada de convênio sobrando em
 * paciente particular. A limpeza acontece no app (limparCondicionaisDadosClinicos)
 * ANTES de gravar.
 *
 * Convênio padrão (ajuste pedido pela usuária): o seletor de convênio vem
 * SEMPRE preenchido com "Particular" — não existe opção "Não informado".
 * Paciente sem convênio definido (ou com o campo vazio no banco) é tratado
 * como Particular.
 */

export const ESTADO_CIVIL_OPCOES = [
  'Solteiro(a)',
  'Casado(a)',
  'União estável',
  'Divorciado(a)',
  'Separado(a)',
  'Viúvo(a)',
]

export const PARENTESCO_OPCOES = [
  'Mãe',
  'Pai',
  'Cônjuge',
  'Filho(a)',
  'Irmão(ã)',
  'Avô(ã)',
  'Tio(a)',
  'Outro',
]

export interface DadosClinicos {
  tem_convenio: boolean
  convenio: string
  convenio_carteirinha: string
  convenio_titular: string
  convenio_ans: string
  convenio_contrato: string
  menor_idade: boolean
  responsavel_nome: string
  responsavel_cpf: string
  responsavel_telefone: string
  responsavel_parentesco: string
  rg: string
  cartao_sus: string
  estado_civil: string
  nacionalidade: string
  profissao: string
  empresa: string
  nome_pai: string
  nome_mae: string
  telefone_fixo: string
  contato_emergencia: string
  indicado_por_paciente: string
  recibo_outro_pagador: boolean
  recibo_pagador_nome: string
  recibo_pagador_cpf: string
  recibo_parentesco: string
}

export const dadosClinicosVazios: DadosClinicos = {
  tem_convenio: false,
  convenio: '',
  convenio_carteirinha: '',
  convenio_titular: '',
  convenio_ans: '',
  convenio_contrato: '',
  menor_idade: false,
  responsavel_nome: '',
  responsavel_cpf: '',
  responsavel_telefone: '',
  responsavel_parentesco: '',
  rg: '',
  cartao_sus: '',
  estado_civil: '',
  nacionalidade: '',
  profissao: '',
  empresa: '',
  nome_pai: '',
  nome_mae: '',
  telefone_fixo: '',
  contato_emergencia: '',
  indicado_por_paciente: '',
  recibo_outro_pagador: false,
  recibo_pagador_nome: '',
  recibo_pagador_cpf: '',
  recibo_parentesco: '',
}

/**
 * Cuidado nº 1 da especificação: campos condicionais LIMPAM quando o
 * interruptor do bloco é desmarcado (nada de convênio sobrando em paciente
 * particular). Chamar ANTES de montar o payload de salvamento.
 */
export function limparCondicionaisDadosClinicos(d: DadosClinicos): DadosClinicos {
  const limpo = { ...d }
  if (!limpo.tem_convenio) {
    limpo.convenio = ''
    limpo.convenio_carteirinha = ''
    limpo.convenio_titular = ''
    limpo.convenio_ans = ''
    limpo.convenio_contrato = ''
  }
  if (!limpo.menor_idade) {
    limpo.responsavel_nome = ''
    limpo.responsavel_cpf = ''
    limpo.responsavel_telefone = ''
    limpo.responsavel_parentesco = ''
  }
  if (!limpo.recibo_outro_pagador) {
    limpo.recibo_pagador_nome = ''
    limpo.recibo_pagador_cpf = ''
    limpo.recibo_parentesco = ''
  }
  return limpo
}

interface PropsDadosClinicosSection {
  /** Paciente em edição (null = novo) — para não listar a si mesmo em "quem indicou" */
  pacienteId: string | null
  secaoAberta: boolean
  onSecaoAbertaChange: (aberta: boolean) => void
  dados: DadosClinicos
  setDados: React.Dispatch<React.SetStateAction<DadosClinicos>>
  /** Aviso em forma de erro (mesmo canal do diálogo — quem tosta é a página) */
  onErro: (title: string, description: string) => void
}

const DadosClinicosSection: React.FC<PropsDadosClinicosSection> = ({
  pacienteId,
  secaoAberta,
  onSecaoAbertaChange,
  dados,
  setDados,
  onErro,
}) => {
  const [convenios, setConvenios] = useState<Convenio[]>([])
  const [conveniosCarregados, setConveniosCarregados] = useState(false)
  const [carregandoConvenios, setCarregandoConvenios] = useState(false)
  const [criandoNovoConvenio, setCriandoNovoConvenio] = useState(false)
  const [novoConvenioNome, setNovoConvenioNome] = useState('')
  const [salvandoConvenio, setSalvandoConvenio] = useState(false)
  const [pacientesIndicacao, setPacientesIndicacao] = useState<Paciente[]>([])
  const [carregandoPacientes, setCarregandoPacientes] = useState(false)
  const novoConvenioInputRef = useRef<HTMLInputElement>(null)

  const atual = <K extends keyof DadosClinicos>(chave: K, valor: DadosClinicos[K]) =>
    setDados((prev) => ({ ...prev, [chave]: valor }))

  /** Id do convênio "Particular" na lista — valor padrão do seletor (regra da usuária). */
  const idConvenioParticular = (lista: Convenio[]) =>
    lista.find((c) => c.nome.trim().toLowerCase() === 'particular')?.id || ''

  /** Lista de convênios (ativos) — carrega quando a seção abre pela 1ª vez. */
  const carregarConvenios = async () => {
    setCarregandoConvenios(true)
    try {
      const lista = await conveniosService.getAll(true)
      setConvenios(lista)
      setConveniosCarregados(true)
    } catch (err: any) {
      onErro('Erro ao carregar convênios', err.message || 'Tente abrir a seção novamente.')
    } finally {
      setCarregandoConvenios(false)
    }
  }

  // Convênio padrão "Particular": ao marcar "Possui convênio" (ou abrir um
  // paciente com o campo vazio), o seletor já parte de Particular — nunca de
  // um estado "Não informado" (que não existe mais).
  useEffect(() => {
    if (!dados.tem_convenio || dados.convenio || !conveniosCarregados) return
    const idParticular = idConvenioParticular(convenios)
    if (idParticular) atual('convenio', idParticular)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dados.tem_convenio, dados.convenio, conveniosCarregados])

  // Pacientes para "quem indicou": id + nome, sem o próprio paciente.
  useEffect(() => {
    if (!secaoAberta || pacientesIndicacao.length > 0) return
    let ativo = true
    setCarregandoPacientes(true)
    pacientesService
      .getAllParaOportunidades()
      .then((todos) => {
        if (!ativo) return
        setPacientesIndicacao(todos.filter((p) => p.id !== pacienteId))
      })
      .catch(() => {
        // Sem a lista de indicação, o campo fica apenas sem opções.
      })
      .finally(() => {
        if (ativo) setCarregandoPacientes(false)
      })
    return () => {
      ativo = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [secaoAberta, pacienteId])

  const handleAbrirSecao = (valor: string | string[]) => {
    const aberta = Array.isArray(valor) ? valor.length > 0 : valor !== ''
    onSecaoAbertaChange(aberta)
    if (aberta && !conveniosCarregados && !carregandoConvenios) {
      carregarConvenios()
    }
  }

  const handleCriarConvenio = async () => {
    const nome = novoConvenioNome.trim()
    if (!nome) return
    // Já existe na lista (comparação sem acento/caixa)? Só seleciona.
    const normalizar = (s: string) =>
      s
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .trim()
    const existente = convenios.find((c) => normalizar(c.nome) === normalizar(nome))
    if (existente) {
      atual('convenio', existente.id)
      setCriandoNovoConvenio(false)
      setNovoConvenioNome('')
      return
    }
    setSalvandoConvenio(true)
    try {
      const criado = await conveniosService.create(nome)
      await carregarConvenios()
      atual('convenio', criado.id)
      setCriandoNovoConvenio(false)
      setNovoConvenioNome('')
    } catch (err: any) {
      onErro('Erro ao criar convênio', err.message || 'Não foi possível criar o convênio.')
    } finally {
      setSalvandoConvenio(false)
    }
  }

  const inputCx = 'mt-1 text-xs sm:text-sm'

  return (
    <Accordion
      type="single"
      collapsible
      value={secaoAberta ? 'clinicos' : ''}
      onValueChange={handleAbrirSecao}
      className="sm:col-span-2"
    >
      <AccordionItem value="clinicos" className="border-slate-200">
        <AccordionTrigger className="text-xs font-semibold text-slate-700 sm:text-sm hover:no-underline py-3">
          Convênio e dados clínicos
          <span className="ml-2 text-[11px] font-normal text-slate-400">
            (opcional — fechar com o cadastro rápido)
          </span>
        </AccordionTrigger>
        <AccordionContent className="space-y-3 pt-1 pb-3">
          {/* ---------- Bloco 1: Convênio ---------- */}
          <div className="space-y-2.5 rounded-lg border border-slate-200 bg-slate-50/40 p-3">
            <div className="flex items-center gap-2">
              <Checkbox
                id="tem-convenio"
                checked={dados.tem_convenio}
                onCheckedChange={(v) => atual('tem_convenio', v === true)}
              />
              <Label htmlFor="tem-convenio" className="text-xs font-medium cursor-pointer">
                Possui convênio
              </Label>
            </div>
            {dados.tem_convenio && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <Label htmlFor="convenio" className="text-xs">
                      Convênio / Plano
                    </Label>
                    {!criandoNovoConvenio && (
                      <Button
                        type="button"
                        variant="link"
                        size="sm"
                        className="h-auto p-0 text-[11px] text-marca-vermelho"
                        onClick={() => {
                          setCriandoNovoConvenio(true)
                          setTimeout(() => novoConvenioInputRef.current?.focus(), 0)
                        }}
                      >
                        + Cadastrar novo convênio
                      </Button>
                    )}
                  </div>
                  {!criandoNovoConvenio ? (
                    <select
                      id="convenio"
                      value={dados.convenio}
                      onChange={(e) => atual('convenio', e.target.value)}
                      className="mt-1 w-full text-xs sm:text-sm border border-slate-200 rounded-md px-2 py-2 bg-white text-slate-700"
                    >
                      {convenios.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.nome}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <div className="mt-1 flex items-center gap-1.5">
                      <Input
                        ref={novoConvenioInputRef}
                        value={novoConvenioNome}
                        onChange={(e) => setNovoConvenioNome(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault()
                            handleCriarConvenio()
                          }
                        }}
                        placeholder="Nome do convênio (ex.: Unimax)"
                        className="text-xs sm:text-sm"
                        aria-label="Nome do novo convênio"
                      />
                      <Button
                        type="button"
                        size="sm"
                        className="h-8 text-xs bg-marca-vermelho hover:bg-marca-vermelho-escuro text-white shrink-0"
                        onClick={handleCriarConvenio}
                        disabled={salvandoConvenio || !novoConvenioNome.trim()}
                      >
                        {salvandoConvenio ? 'Criando...' : 'Criar'}
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-8 text-xs shrink-0"
                        onClick={() => {
                          setCriandoNovoConvenio(false)
                          setNovoConvenioNome('')
                        }}
                      >
                        Cancelar
                      </Button>
                    </div>
                  )}
                  <p className="mt-1 text-[11px] text-slate-500">
                    Não achou? Cadastre aqui mesmo — a lista vive em Configurações › Convênios.
                  </p>
                </div>
                <div>
                  <Label htmlFor="convenio-carteirinha" className="text-xs">
                    Nº da carteirinha
                  </Label>
                  <Input
                    id="convenio-carteirinha"
                    value={dados.convenio_carteirinha}
                    onChange={(e) => atual('convenio_carteirinha', e.target.value)}
                    className={inputCx}
                  />
                </div>
                <div>
                  <Label htmlFor="convenio-titular" className="text-xs">
                    Titular
                  </Label>
                  <Input
                    id="convenio-titular"
                    value={dados.convenio_titular}
                    onChange={(e) => atual('convenio_titular', e.target.value)}
                    className={inputCx}
                  />
                </div>
                <div>
                  <Label htmlFor="convenio-ans" className="text-xs">
                    Nº ANS
                  </Label>
                  <Input
                    id="convenio-ans"
                    inputMode="numeric"
                    value={dados.convenio_ans}
                    onChange={(e) => atual('convenio_ans', e.target.value)}
                    className={inputCx}
                  />
                </div>
                <div>
                  <Label htmlFor="convenio-contrato" className="text-xs">
                    Nº do contrato
                  </Label>
                  <Input
                    id="convenio-contrato"
                    value={dados.convenio_contrato}
                    onChange={(e) => atual('convenio_contrato', e.target.value)}
                    className={inputCx}
                  />
                </div>
              </div>
            )}
          </div>

          {/* ---------- Bloco 2: Responsável (obrigatório se menor de idade) ---------- */}
          <div className="space-y-2.5 rounded-lg border border-slate-200 bg-slate-50/40 p-3">
            <div className="flex items-center gap-2">
              <Checkbox
                id="menor-idade"
                checked={dados.menor_idade}
                onCheckedChange={(v) => atual('menor_idade', v === true)}
              />
              <Label htmlFor="menor-idade" className="text-xs font-medium cursor-pointer">
                Menor de idade
              </Label>
            </div>
            {dados.menor_idade && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <Label htmlFor="responsavel-nome" className="text-xs">
                    Nome do responsável *
                  </Label>
                  <Input
                    id="responsavel-nome"
                    required={dados.menor_idade}
                    autoComplete="off"
                    value={dados.responsavel_nome}
                    onChange={(e) => atual('responsavel_nome', e.target.value)}
                    className={inputCx}
                  />
                </div>
                <div>
                  <Label htmlFor="responsavel-cpf" className="text-xs">
                    CPF do responsável
                  </Label>
                  <Input
                    id="responsavel-cpf"
                    inputMode="numeric"
                    autoComplete="off"
                    value={dados.responsavel_cpf}
                    onChange={(e) => atual('responsavel_cpf', e.target.value)}
                    placeholder="000.000.000-00"
                    className={inputCx}
                  />
                </div>
                <div>
                  <Label htmlFor="responsavel-telefone" className="text-xs">
                    Telefone do responsável
                  </Label>
                  <Input
                    id="responsavel-telefone"
                    type="tel"
                    autoComplete="off"
                    value={dados.responsavel_telefone}
                    onChange={(e) => atual('responsavel_telefone', e.target.value)}
                    placeholder="(11) 98888-0000"
                    className={inputCx}
                  />
                </div>
                <div>
                  <Label htmlFor="responsavel-parentesco" className="text-xs">
                    Parentesco
                  </Label>
                  <select
                    id="responsavel-parentesco"
                    value={dados.responsavel_parentesco}
                    onChange={(e) => atual('responsavel_parentesco', e.target.value)}
                    className="mt-1 w-full text-xs sm:text-sm border border-slate-200 rounded-md px-2 py-2 bg-white text-slate-700"
                  >
                    <option value="">Não informado</option>
                    {PARENTESCO_OPCOES.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}
          </div>

          {/* ---------- Bloco 3: Documentos ---------- */}
          <div className="space-y-2.5 rounded-lg border border-slate-200 bg-slate-50/40 p-3">
            <p className="text-xs font-semibold text-slate-700">Documentos e dados pessoais</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label htmlFor="doc-rg" className="text-xs">
                  RG
                </Label>
                <Input
                  id="doc-rg"
                  autoComplete="off"
                  value={dados.rg}
                  onChange={(e) => atual('rg', e.target.value)}
                  className={inputCx}
                />
              </div>
              <div>
                <Label htmlFor="cartao-sus" className="text-xs">
                  Cartão SUS
                </Label>
                <Input
                  id="cartao-sus"
                  inputMode="numeric"
                  autoComplete="off"
                  value={dados.cartao_sus}
                  onChange={(e) => atual('cartao_sus', e.target.value)}
                  className={inputCx}
                />
              </div>
              <div>
                <Label htmlFor="estado-civil" className="text-xs">
                  Estado civil
                </Label>
                <select
                  id="estado-civil"
                  value={dados.estado_civil}
                  onChange={(e) => atual('estado_civil', e.target.value)}
                  className="mt-1 w-full text-xs sm:text-sm border border-slate-200 rounded-md px-2 py-2 bg-white text-slate-700"
                >
                  <option value="">Não informado</option>
                  {ESTADO_CIVIL_OPCOES.map((e) => (
                    <option key={e} value={e}>
                      {e}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <Label htmlFor="nacionalidade" className="text-xs">
                  Nacionalidade
                </Label>
                <Input
                  id="nacionalidade"
                  autoComplete="off"
                  value={dados.nacionalidade}
                  onChange={(e) => atual('nacionalidade', e.target.value)}
                  className={inputCx}
                />
              </div>
              <div>
                <Label htmlFor="profissao" className="text-xs">
                  Profissão
                </Label>
                <Input
                  id="profissao"
                  autoComplete="off"
                  value={dados.profissao}
                  onChange={(e) => atual('profissao', e.target.value)}
                  className={inputCx}
                />
              </div>
              <div>
                <Label htmlFor="empresa" className="text-xs">
                  Empresa
                </Label>
                <Input
                  id="empresa"
                  autoComplete="off"
                  value={dados.empresa}
                  onChange={(e) => atual('empresa', e.target.value)}
                  className={inputCx}
                />
              </div>
              <div>
                <Label htmlFor="nome-pai" className="text-xs">
                  Nome do pai
                </Label>
                <Input
                  id="nome-pai"
                  autoComplete="off"
                  value={dados.nome_pai}
                  onChange={(e) => atual('nome_pai', e.target.value)}
                  className={inputCx}
                />
              </div>
              <div>
                <Label htmlFor="nome-mae" className="text-xs">
                  Nome da mãe
                </Label>
                <Input
                  id="nome-mae"
                  autoComplete="off"
                  value={dados.nome_mae}
                  onChange={(e) => atual('nome_mae', e.target.value)}
                  className={inputCx}
                />
              </div>
            </div>
          </div>

          {/* ---------- Bloco 4: Recibo (outro pagador) ---------- */}
          <div className="space-y-2.5 rounded-lg border border-slate-200 bg-slate-50/40 p-3">
            <div className="flex items-center gap-2">
              <Checkbox
                id="recibo-outro-pagador"
                checked={dados.recibo_outro_pagador}
                onCheckedChange={(v) => atual('recibo_outro_pagador', v === true)}
              />
              <Label htmlFor="recibo-outro-pagador" className="text-xs font-medium cursor-pointer">
                Quem paga não é o paciente (recibo em outro nome)
              </Label>
            </div>
            {dados.recibo_outro_pagador && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <Label htmlFor="recibo-pagador-nome" className="text-xs">
                    Nome do pagador
                  </Label>
                  <Input
                    id="recibo-pagador-nome"
                    autoComplete="off"
                    value={dados.recibo_pagador_nome}
                    onChange={(e) => atual('recibo_pagador_nome', e.target.value)}
                    className={inputCx}
                  />
                </div>
                <div>
                  <Label htmlFor="recibo-pagador-cpf" className="text-xs">
                    CPF do pagador
                  </Label>
                  <Input
                    id="recibo-pagador-cpf"
                    inputMode="numeric"
                    autoComplete="off"
                    value={dados.recibo_pagador_cpf}
                    onChange={(e) => atual('recibo_pagador_cpf', e.target.value)}
                    placeholder="000.000.000-00"
                    className={inputCx}
                  />
                </div>
                <div>
                  <Label htmlFor="recibo-parentesco" className="text-xs">
                    Parentesco com o paciente
                  </Label>
                  <select
                    id="recibo-parentesco"
                    value={dados.recibo_parentesco}
                    onChange={(e) => atual('recibo_parentesco', e.target.value)}
                    className="mt-1 w-full text-xs sm:text-sm border border-slate-200 rounded-md px-2 py-2 bg-white text-slate-700"
                  >
                    <option value="">Não informado</option>
                    {PARENTESCO_OPCOES.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}
          </div>

          {/* ---------- Bloco 5: Contato adicional ---------- */}
          <div className="space-y-2.5 rounded-lg border border-slate-200 bg-slate-50/40 p-3">
            <p className="text-xs font-semibold text-slate-700">Contato adicional</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label htmlFor="telefone-fixo" className="text-xs">
                  Telefone fixo
                </Label>
                <Input
                  id="telefone-fixo"
                  type="tel"
                  autoComplete="off"
                  value={dados.telefone_fixo}
                  onChange={(e) => atual('telefone_fixo', e.target.value)}
                  placeholder="(11) 3333-0000"
                  className={inputCx}
                />
              </div>
              <div>
                <Label htmlFor="contato-emergencia" className="text-xs">
                  Contato de emergência
                </Label>
                <Input
                  id="contato-emergencia"
                  autoComplete="off"
                  value={dados.contato_emergencia}
                  onChange={(e) => atual('contato_emergencia', e.target.value)}
                  placeholder="Nome e telefone"
                  className={inputCx}
                />
              </div>
              <div className="sm:col-span-2">
                <Label htmlFor="indicado-por" className="text-xs">
                  Quem indicou (paciente da clínica)
                </Label>
                <select
                  id="indicado-por"
                  value={dados.indicado_por_paciente}
                  onChange={(e) => atual('indicado_por_paciente', e.target.value)}
                  className="mt-1 w-full text-xs sm:text-sm border border-slate-200 rounded-md px-2 py-2 bg-white text-slate-700"
                >
                  <option value="">
                    {carregandoPacientes ? 'Carregando pacientes...' : 'Ninguém — ou outro motivo'}
                  </option>
                  {pacientesIndicacao.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nome}
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-[11px] text-slate-500">
                  Vínculo com outro paciente da base — para campanhas de indicação.
                </p>
              </div>
            </div>
          </div>
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  )
}

export default DadosClinicosSection
