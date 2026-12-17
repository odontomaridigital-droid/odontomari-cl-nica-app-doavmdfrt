import React, { useState, useRef, useEffect } from 'react'
import { Consulta, Paciente, PreferenciaHorarioTipo } from '@/types'
import { pacientesService, consultasService } from '@/services/clinica'
import { HORAS_OPCOES, PREFERENCIA_OPCOES, ORIGENS } from '@/lib/pacienteCampos'
import { formatDateBr } from '@/lib/formatters'
import { comprimirImagem } from '@/lib/imagemUpload'
import { urlArquivoProtegido } from '@/lib/pacienteFoto'
import { CampoComIA } from '@/components/voz/CampoComIA'
import { Clock, Loader2, ImagePlus, Trash2 as TrashIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import {
  EnderecoForm,
  enderecoVazio,
  formatCep,
  buscarEnderecoPorCep,
  montarEnderecoTexto,
  enderecoDeRegistro,
} from '@/lib/endereco'
import {
  DadosClinicos,
  dadosClinicosVazios,
  limparCondicionaisDadosClinicos,
  menorDeIdadePelaData,
} from './DadosClinicosSection'
import DadosClinicosSection from './DadosClinicosSection'

/**
 * Formulário de paciente em diálogo — o MESMO usado pela tela de Pacientes.
 * Atende criar e editar; a edição pode vir de duas portas:
 *   • tela Pacientes (botão de editar na lista);
 *   • diálogo da consulta na Agenda (botão "Dados do paciente").
 * O componente NÃO tosta: quem avisa é a página que o abriu (padrão dos
 * diálogos da agenda — toast único, disparado fora do diálogo). O resultado do
 * salvamento volta por onSalvo com o paciente atualizado.
 */
interface PropsDialogPaciente {
  open: boolean
  /** Paciente em edição, ou null para criar um novo. */
  paciente: Paciente | null
  onOpenChange: (open: boolean) => void
  /** Chamado DEPOIS de gravar no banco, com o paciente já salvo. */
  onSalvo: (paciente: Paciente) => void
  /** Só para o aviso de campos obrigatórios (nome/telefone vazios). */
  onErro: (title: string, description: string) => void
}

export const DialogPaciente: React.FC<PropsDialogPaciente> = ({
  open,
  paciente,
  onOpenChange,
  onSalvo,
  onErro,
}) => {
  const [formData, setFormData] = useState({
    nome: '',
    telefone: '',
    email: '',
    data_nascimento: '',
    cpf: '',
    observacoes: '',
  })
  const [preferencia, setPreferencia] = useState({ tipo: '', de: '', ate: '', obs: '' })
  const [origem, setOrigem] = useState('')
  const [origemComplemento, setOrigemComplemento] = useState('')
  // Convênio e dados clínicos — seção recolhível, FECHADA por padrão
  const [dadosClinicos, setDadosClinicos] = useState<DadosClinicos>(dadosClinicosVazios)
  const [secaoClinicosAberta, setSecaoClinicosAberta] = useState(false)
  const [fotoPreview, setFotoPreview] = useState<string | null>(null)
  const [fotoRemovida, setFotoRemovida] = useState<boolean>(false)
  const fotoFileRef = useRef<File | null>(null)
  const fotoInputRef = useRef<HTMLInputElement>(null)
  const [saving, setSaving] = useState<boolean>(false)
  // Último atendimento do paciente em edição (só aparece ao editar).
  const [ultimo, setUltimo] = useState<Consulta | null>(null)
  // Lista de pacientes chega enxuta (só os campos do card) para carregar
  // rápido na conexão da usuária — quando o diálogo abre para EDITAR, busca
  // o registro COMPLETO pelo id antes de preencher (senão salvar gravaria
  // vazio em cima dos ~40 campos que a lista não trouxe).
  const [completo, setCompleto] = useState<Paciente | null>(null)
  const [carregandoCompleto, setCarregandoCompleto] = useState(false)
  // Espelho do prop em ref: a busca depende só do id, para não disparar de
  // novo (e limpar o formulário) quando o pai recria o objeto paciente.
  const pacienteRef = useRef<Paciente | null>(paciente)
  pacienteRef.current = paciente

  const handleFotoEscolhida = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    try {
      const comprimida = await comprimirImagem(file, 500, 0.85)
      fotoFileRef.current = comprimida
      setFotoPreview(URL.createObjectURL(comprimida))
      setFotoRemovida(false)
    } catch (err: any) {
      onErro('Foto inválida', err.message || 'Não foi possível processar a imagem.')
    }
  }

  const handleRemoverFoto = () => {
    fotoFileRef.current = null
    setFotoPreview(null)
    setFotoRemovida(true)
  }

  // Endereço estruturado (CEP -> ViaCEP -> número)
  const [enderecoForm, setEnderecoForm] = useState<EnderecoForm>(enderecoVazio)
  const [cepStatus, setCepStatus] = useState<'idle' | 'loading' | 'ok' | 'error'>('idle')
  const [cepMensagem, setCepMensagem] = useState<string>('')
  const cepRequestRef = useRef<number>(0)
  const numeroRef = useRef<HTMLInputElement>(null)

  const resetCep = () => {
    cepRequestRef.current += 1
    setCepStatus('idle')
    setCepMensagem('')
  }

  const buscarCep = async (cep: string) => {
    const requestId = ++cepRequestRef.current
    setCepStatus('loading')
    setCepMensagem('')
    try {
      const dados = await buscarEnderecoPorCep(cep)
      if (requestId !== cepRequestRef.current) return
      setEnderecoForm((prev) => ({ ...prev, ...dados }))
      setCepStatus('ok')
      setCepMensagem('Endereço encontrado. Informe o número.')
      setTimeout(() => numeroRef.current?.focus(), 0)
    } catch (err: any) {
      if (requestId !== cepRequestRef.current) return
      setCepStatus('error')
      setCepMensagem(err.message)
    }
  }

  const handleCepChange = (value: string) => {
    const cep = formatCep(value)
    setEnderecoForm((prev) => ({ ...prev, cep }))
    resetCep()
    if (cep.replace(/\D/g, '').length === 8) {
      buscarCep(cep)
    }
  }

  const handleCepBlur = () => {
    const digits = enderecoForm.cep.replace(/\D/g, '')
    if (digits.length > 0 && digits.length < 8) {
      setCepStatus('error')
      setCepMensagem('CEP incompleto. Informe os 8 dígitos ou preencha o endereço manualmente.')
    }
  }

  // Registro completo: ao abrir para edição, busca o registro inteiro pelo id
  // (a lista só entregou o resumo do card). Falha = usa o resumo, como antes.
  // Zera o registro antigo ao abrir: o formulário só preenche quando o
  // registro (completo ou o resumo, em caso de falha) chega.
  useEffect(() => {
    if (!open || !paciente) {
      setCompleto(null)
      return
    }
    let vivo = true
    setCompleto(null)
    setCarregandoCompleto(true)
    pacientesService
      .getById(paciente.id)
      .then((p) => {
        if (vivo) setCompleto(p)
      })
      .catch(() => {
        if (vivo) setCompleto(paciente)
      })
      .finally(() => {
        if (vivo) setCarregandoCompleto(false)
      })
    return () => {
      vivo = false
    }
    // Dependência só do id: se o pai recriar o objeto paciente com o diálogo
    // aberto, a busca NÃO roda de novo (não limpa o que a pessoa já digitou).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, paciente?.id])

  useEffect(() => {
    if (!open) return
    // Só preenche com o registro que é DESTE paciente — evita, na reabertura
    // para outro paciente, um frame com os dados do anterior ainda em memória.
    const p = completo && paciente && completo.id === paciente.id ? completo : null
    if (p) {
      setFormData({
        nome: p.nome || '',
        telefone: p.telefone || '',
        email: p.email || '',
        data_nascimento: p.data_nascimento ? p.data_nascimento.split(' ')[0].split('T')[0] : '',
        cpf: p.cpf || '',
        observacoes: p.observacoes || '',
      })
      setPreferencia({
        tipo: p.preferencia_horario_tipo || '',
        de: p.preferencia_horario_de || '',
        ate: p.preferencia_horario_ate || '',
        obs: p.preferencia_horario_obs || '',
      })
      setOrigem(p.origem || '')
      setOrigemComplemento(p.origem_complemento || '')
      setDadosClinicos({
        ...dadosClinicosVazios,
        tem_convenio: !!p.tem_convenio,
        convenio: p.convenio || '',
        convenio_carteirinha: p.convenio_carteirinha || '',
        convenio_titular: p.convenio_titular || '',
        convenio_ans: p.convenio_ans || '',
        convenio_contrato: p.convenio_contrato || '',
        menor_idade: !!p.menor_idade,
        responsavel_nome: p.responsavel_nome || '',
        responsavel_cpf: p.responsavel_cpf || '',
        responsavel_telefone: p.responsavel_telefone || '',
        responsavel_parentesco: p.responsavel_parentesco || '',
        rg: p.rg || '',
        cartao_sus: p.cartao_sus || '',
        estado_civil: p.estado_civil || '',
        nacionalidade: p.nacionalidade || '',
        profissao: p.profissao || '',
        empresa: p.empresa || '',
        nome_pai: p.nome_pai || '',
        nome_mae: p.nome_mae || '',
        telefone_fixo: p.telefone_fixo || '',
        contato_emergencia: p.contato_emergencia || '',
        indicado_por_paciente: p.indicado_por_paciente || '',
        recibo_outro_pagador: !!p.recibo_outro_pagador,
        recibo_pagador_nome: p.recibo_pagador_nome || '',
        recibo_pagador_cpf: p.recibo_pagador_cpf || '',
        recibo_parentesco: p.recibo_parentesco || '',
      })
      setEnderecoForm(enderecoDeRegistro(p))
      // Foto é arquivo protegido: a URL vem do servidor, com o token da
      // sessão. Vazio = ainda carregando (mostra o quadro vazio).
      setFotoPreview(null)
      setFotoRemovida(false)
      fotoFileRef.current = null
      if (p.foto) {
        urlArquivoProtegido(p as unknown as { id: string; collectionName?: string }, p.foto).then(
          (u) => {
            if (u) setFotoPreview(u)
          },
        )
      }
      // Último atendimento (linha informativa do formulário da tela Pacientes).
      setUltimo(null)
      consultasService
        .getByPaciente(p.id, { fields: 'id,data,hora_inicio,status' })
        .then((todas) => {
          const realizadas = todas.filter((c) => c.status === 'realizada')
          realizadas.sort(
            (a, b) =>
              (b.data || '').localeCompare(a.data || '') ||
              (b.hora_inicio || '').localeCompare(a.hora_inicio || ''),
          )
          setUltimo(realizadas[0] || null)
        })
        .catch(() => {
          // Sem a linha de último atendimento, o cadastro segue editável.
        })
    } else {
      // Novo paciente: formulário em branco.
      setFormData({
        nome: '',
        telefone: '',
        email: '',
        data_nascimento: '',
        cpf: '',
        observacoes: '',
      })
      setPreferencia({ tipo: '', de: '', ate: '', obs: '' })
      setOrigem('')
      setOrigemComplemento('')
      setDadosClinicos(dadosClinicosVazios)
      setSecaoClinicosAberta(false)
      setEnderecoForm(enderecoVazio)
      setFotoPreview(null)
      setFotoRemovida(false)
      fotoFileRef.current = null
      setUltimo(null)
    }
    resetCep()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, paciente?.id, completo])

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    // Editando: não salvar enquanto o registro completo não chegou (salvaria
    // vazio em cima dos campos que a lista enxuta não trouxe).
    if (carregandoCompleto) return
    if (!formData.nome.trim() || !formData.telefone.trim()) {
      onErro('Campos obrigatórios', 'Nome e telefone são obrigatórios.')
      return
    }

    // Menor de 18 anos CALCULADO pela data de nascimento exige responsável
    // (regra da especificação): sem data, vale a flag antiga menor_idade do
    // banco; com data, vale o cálculo — completou 18, vira adulto sozinho.
    const menorPelaData = menorDeIdadePelaData(formData.data_nascimento)
    const menorIdade = formData.data_nascimento ? menorPelaData : dadosClinicos.menor_idade
    if (menorIdade && !dadosClinicos.responsavel_nome.trim()) {
      setSecaoClinicosAberta(true)
      onErro(
        'Responsável obrigatório',
        'Paciente menor de idade (menos de 18 anos pela data de nascimento): informe o nome do responsável.',
      )
      return
    }

    setSaving(true)
    try {
      // Cuidado nº 1 da especificação: condicionais que saem LIMPAM os campos
      // do bloco antes de gravar — convênio de volta em "Particular" (nada
      // sobrando em paciente particular) e paciente que virou adulto (ou sem
      // data e sem a flag antiga) não guarda responsável.
      const clinicos = limparCondicionaisDadosClinicos(dadosClinicos, formData.data_nascimento)
      const payload: any = {
        ...formData,
        ...enderecoForm,
        endereco: montarEnderecoTexto(enderecoForm),
        nome: formData.nome.trim(),
        telefone: formData.telefone.trim(),
        preferencia_horario_tipo: (preferencia.tipo || null) as PreferenciaHorarioTipo | null,
        preferencia_horario_de: preferencia.de || null,
        preferencia_horario_ate: preferencia.ate || null,
        preferencia_horario_obs: preferencia.obs.trim() || null,
        origem: origem || null,
        origem_complemento: origemComplemento.trim() || null,
        ...clinicos,
        // Sincronismo dos campos lidos por outras telas: menor_idade segue o
        // CÁLCULO pela data de nascimento (flag antiga só sem data); tem_convenio
        // reflete se há convênio de verdade (Particular/limpo = false).
        tem_convenio: !!clinicos.convenio,
        menor_idade: menorIdade,
        recibo_outro_pagador: clinicos.recibo_outro_pagador,
      }
      if (formData.data_nascimento) {
        payload.data_nascimento = `${formData.data_nascimento} 00:00:00.000Z`
      } else {
        payload.data_nascimento = null
      }
      if (fotoRemovida) payload.foto = null

      let salvo: Paciente
      if (paciente) {
        salvo = await pacientesService.update(
          paciente.id,
          payload,
          fotoFileRef.current || undefined,
        )
      } else {
        salvo = await pacientesService.create(payload, fotoFileRef.current || undefined)
      }
      onOpenChange(false)
      onSalvo(salvo)
    } catch (err: any) {
      onErro('Erro ao salvar', err.message || 'Não foi possível salvar o paciente.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{paciente ? 'Editar Paciente' : 'Novo Paciente'}</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSave} className="space-y-4 py-2">
          {paciente && (
            <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-3">
              <p className="text-xs text-slate-700 flex items-center gap-1.5 flex-wrap">
                <Clock className="w-3.5 h-3.5 text-marca-vermelho" />
                <span className="font-semibold text-slate-600">Último atendimento:</span>
                {!ultimo ? (
                  <span className="text-slate-400">— (nenhum ainda)</span>
                ) : (
                  <span>
                    {formatDateBr(ultimo.data)} — {ultimo.hora_inicio || ''}
                  </span>
                )}
              </p>
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <Label htmlFor="nome" className="text-xs">
                Nome Completo *
              </Label>
              <Input
                id="nome"
                required
                autoComplete="name"
                value={formData.nome}
                onChange={(e) => setFormData({ ...formData, nome: e.target.value })}
                placeholder="Nome do paciente"
                className="mt-1 text-xs sm:text-sm"
              />
            </div>

            <div>
              <Label htmlFor="telefone" className="text-xs">
                Telefone / WhatsApp *
              </Label>
              <Input
                id="telefone"
                required
                type="tel"
                autoComplete="tel"
                value={formData.telefone}
                onChange={(e) => setFormData({ ...formData, telefone: e.target.value })}
                placeholder="(11) 98888-0000"
                className="mt-1 text-xs sm:text-sm"
              />
            </div>

            <div>
              <Label htmlFor="email" className="text-xs">
                E-mail
              </Label>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                placeholder="paciente@exemplo.com"
                className="mt-1 text-xs sm:text-sm"
              />
            </div>

            <div>
              <Label htmlFor="nasc" className="text-xs">
                Data de Nascimento
              </Label>
              <Input
                id="nasc"
                type="date"
                value={formData.data_nascimento}
                onChange={(e) => setFormData({ ...formData, data_nascimento: e.target.value })}
                className="mt-1 text-xs sm:text-sm"
              />
            </div>

            <div>
              <Label htmlFor="cpf" className="text-xs">
                CPF
              </Label>
              <Input
                id="cpf"
                inputMode="numeric"
                value={formData.cpf}
                onChange={(e) => setFormData({ ...formData, cpf: e.target.value })}
                placeholder="000.000.000-00"
                className="mt-1 text-xs sm:text-sm"
              />
            </div>

            <div className="sm:col-span-2 space-y-3 rounded-lg border border-slate-200 bg-slate-50/40 p-3">
              <p className="text-xs font-semibold text-slate-700">Endereço</p>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <Label htmlFor="cep" className="text-xs">
                    CEP
                  </Label>
                  <div className="relative">
                    <Input
                      id="cep"
                      inputMode="numeric"
                      autoComplete="postal-code"
                      value={enderecoForm.cep}
                      onChange={(e) => handleCepChange(e.target.value)}
                      onBlur={handleCepBlur}
                      placeholder="00000-000"
                      className="mt-1 pr-8 text-xs sm:text-sm font-semibold"
                    />
                    {cepStatus === 'loading' && (
                      <Loader2 className="w-4 h-4 text-marca-vermelho animate-spin absolute right-2.5 top-3" />
                    )}
                  </div>
                  {cepMensagem && (
                    <p
                      className={`mt-1 text-[11px] ${
                        cepStatus === 'error' ? 'text-red-600' : 'text-marca-vermelho-escuro'
                      }`}
                    >
                      {cepMensagem}
                    </p>
                  )}
                </div>

                <div className="sm:col-span-2">
                  <Label htmlFor="logradouro" className="text-xs">
                    Rua / Logradouro
                  </Label>
                  <Input
                    id="logradouro"
                    autoComplete="street-address"
                    value={enderecoForm.logradouro}
                    onChange={(e) =>
                      setEnderecoForm({ ...enderecoForm, logradouro: e.target.value })
                    }
                    placeholder="Rua, avenida, travessa..."
                    className="mt-1 text-xs sm:text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <Label htmlFor="numero" className="text-xs">
                    Número
                  </Label>
                  <Input
                    id="numero"
                    ref={numeroRef}
                    value={enderecoForm.numero}
                    onChange={(e) => setEnderecoForm({ ...enderecoForm, numero: e.target.value })}
                    placeholder="Nº"
                    className={`mt-1 text-xs sm:text-sm ${
                      cepStatus === 'ok' && !enderecoForm.numero
                        ? 'ring-2 ring-marca-vermelho border-marca-vermelho'
                        : ''
                    }`}
                  />
                </div>

                <div className="sm:col-span-2">
                  <Label htmlFor="complemento" className="text-xs">
                    Complemento
                  </Label>
                  <Input
                    id="complemento"
                    value={enderecoForm.complemento}
                    onChange={(e) =>
                      setEnderecoForm({ ...enderecoForm, complemento: e.target.value })
                    }
                    placeholder="Apto, bloco, sala..."
                    className="mt-1 text-xs sm:text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div className="sm:col-span-2">
                  <Label htmlFor="bairro" className="text-xs">
                    Bairro
                  </Label>
                  <Input
                    id="bairro"
                    value={enderecoForm.bairro}
                    onChange={(e) => setEnderecoForm({ ...enderecoForm, bairro: e.target.value })}
                    className="mt-1 text-xs sm:text-sm"
                  />
                </div>

                <div>
                  <Label htmlFor="cidade" className="text-xs">
                    Cidade
                  </Label>
                  <Input
                    id="cidade"
                    value={enderecoForm.cidade}
                    onChange={(e) => setEnderecoForm({ ...enderecoForm, cidade: e.target.value })}
                    className="mt-1 text-xs sm:text-sm"
                  />
                </div>

                <div>
                  <Label htmlFor="uf" className="text-xs">
                    UF
                  </Label>
                  <Input
                    id="uf"
                    maxLength={2}
                    value={enderecoForm.uf}
                    onChange={(e) =>
                      setEnderecoForm({ ...enderecoForm, uf: e.target.value.toUpperCase() })
                    }
                    placeholder="SP"
                    className="mt-1 text-xs sm:text-sm"
                  />
                </div>
              </div>
            </div>

            <div className="sm:col-span-2">
              <CampoComIA
                label="Observações Gerais / Alergias / Histórico"
                contexto="observações gerais do cadastro de um paciente de clínica odontológica: alergias, sensibilidade, histórico prévio"
                rows={3}
                value={formData.observacoes || ''}
                onChange={(texto) => setFormData((f) => ({ ...f, observacoes: texto }))}
                placeholder="Alergia a medicamentos, sensibilidade, histórico prévio..."
                onErro={onErro}
              />
            </div>

            {/* Foto do paciente */}
            <div className="sm:col-span-2 space-y-2 rounded-lg border border-slate-200 bg-slate-50/40 p-3">
              <p className="text-xs font-semibold text-slate-700">Foto do paciente</p>
              <div className="flex items-center gap-3">
                {fotoPreview ? (
                  <img
                    src={fotoPreview}
                    alt="Pré-visualização da foto"
                    width={64}
                    height={64}
                    className="w-16 h-16 rounded-full object-cover border border-slate-200"
                  />
                ) : (
                  <div className="w-16 h-16 rounded-full bg-white border border-dashed border-slate-300 flex items-center justify-center text-slate-300">
                    <ImagePlus className="w-5 h-5" />
                  </div>
                )}
                <div className="flex flex-col gap-1.5">
                  <input
                    ref={fotoInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleFotoEscolhida}
                    aria-label="Escolher foto do paciente"
                  />
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="text-xs h-8"
                      onClick={() => fotoInputRef.current?.click()}
                    >
                      <ImagePlus className="w-3.5 h-3.5 mr-1" />
                      {fotoPreview ? 'Trocar foto' : 'Adicionar foto'}
                    </Button>
                    {fotoPreview && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="text-xs h-8 text-red-600 hover:text-red-700 hover:bg-red-50"
                        onClick={handleRemoverFoto}
                      >
                        <TrashIcon className="w-3.5 h-3.5 mr-1" />
                        Remover
                      </Button>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-500">
                    JPG ou PNG. A imagem é reduzida para ~500px automaticamente.
                  </p>
                </div>
              </div>
            </div>

            {/* Convênio e dados clínicos — seção recolhível, FECHADA por padrão.
                Compartilhada com a tela de Pacientes: não quebra em 393 px. */}
            <DadosClinicosSection
              pacienteId={paciente?.id || null}
              dataNascimento={formData.data_nascimento}
              secaoAberta={secaoClinicosAberta}
              onSecaoAbertaChange={setSecaoClinicosAberta}
              dados={dadosClinicos}
              setDados={setDadosClinicos}
              onErro={onErro}
            />

            {/* Preferência de horário */}
            <div className="sm:col-span-2 space-y-2.5 rounded-lg border border-slate-200 bg-slate-50/40 p-3">
              <p className="text-xs font-semibold text-slate-700">
                Preferência de horário para atendimento
              </p>
              <div className="flex flex-wrap gap-1.5">
                {PREFERENCIA_OPCOES.map((op) => (
                  <button
                    key={op.valor}
                    type="button"
                    onClick={() =>
                      setPreferencia((prev) => ({
                        ...prev,
                        tipo: prev.tipo === op.valor ? '' : op.valor,
                      }))
                    }
                    className={`text-[11px] sm:text-xs px-2.5 py-1 rounded-full border transition-colors ${
                      preferencia.tipo === op.valor
                        ? 'bg-marca-vermelho text-white border-marca-vermelho'
                        : 'bg-white text-slate-600 border-slate-200 hover:border-marca-vermelho hover:text-marca-vermelho'
                    }`}
                  >
                    {op.rotulo}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[11px] text-slate-500">Ou uma faixa livre:</span>
                <span className="text-[11px] text-slate-500">entre</span>
                <select
                  value={preferencia.de}
                  onChange={(e) => setPreferencia((prev) => ({ ...prev, de: e.target.value }))}
                  className="text-xs border border-slate-200 rounded-md px-1.5 py-1 bg-white text-slate-700"
                >
                  <option value="">--:--</option>
                  {HORAS_OPCOES.map((h) => (
                    <option key={h} value={h}>
                      {h}
                    </option>
                  ))}
                </select>
                <span className="text-[11px] text-slate-500">e</span>
                <select
                  value={preferencia.ate}
                  onChange={(e) => setPreferencia((prev) => ({ ...prev, ate: e.target.value }))}
                  className="text-xs border border-slate-200 rounded-md px-1.5 py-1 bg-white text-slate-700"
                >
                  <option value="">--:--</option>
                  {HORAS_OPCOES.map((h) => (
                    <option key={h} value={h}>
                      {h}
                    </option>
                  ))}
                </select>
              </div>
              <Input
                value={preferencia.obs}
                onChange={(e) => setPreferencia((prev) => ({ ...prev, obs: e.target.value }))}
                placeholder="Observação livre (opcional). Ex.: prefere a primeira consulta do dia"
                className="text-xs sm:text-sm"
              />
            </div>

            {/* Origem / como chegou */}
            <div className="sm:col-span-2 space-y-2 rounded-lg border border-slate-200 bg-slate-50/40 p-3">
              <p className="text-xs font-semibold text-slate-700">Como chegou à clínica</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <Label htmlFor="origem" className="text-xs">
                    Origem
                  </Label>
                  <select
                    id="origem"
                    value={origem}
                    onChange={(e) => setOrigem(e.target.value)}
                    className="mt-1 w-full text-xs sm:text-sm border border-slate-200 rounded-md px-2 py-2 bg-white text-slate-700"
                  >
                    <option value="">Não informado</option>
                    {ORIGENS.map((o) => (
                      <option key={o} value={o}>
                        {o}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <Label htmlFor="origem-complemento" className="text-xs">
                    Complemento {origem === 'Outro' ? '*' : '(opcional)'}
                  </Label>
                  <Input
                    id="origem-complemento"
                    value={origemComplemento}
                    onChange={(e) => setOrigemComplemento(e.target.value)}
                    placeholder={
                      origem === 'Outro'
                        ? 'Descreva a origem'
                        : 'Ex.: nome de quem indicou, @ do Instagram...'
                    }
                    className="mt-1 text-xs sm:text-sm"
                  />
                </div>
              </div>
            </div>
          </div>

          <DialogFooter className="gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={saving}
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              className="bg-marca-vermelho hover:bg-marca-vermelho-escuro text-white"
              disabled={saving || carregandoCompleto}
            >
              {saving || carregandoCompleto ? 'Salvando...' : 'Salvar Paciente'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
