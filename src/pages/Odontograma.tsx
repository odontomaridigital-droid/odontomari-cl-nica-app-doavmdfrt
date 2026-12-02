import React from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { ArrowLeft, Info } from 'lucide-react'
import { pacientesService } from '@/services/clinica'
import { Paciente, Prontuario, Orcamento } from '@/types'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { PacienteAvatar } from '@/components/PacienteAvatar'
import { IconeDente } from '@/components/odontograma/IconeDente'
import { OdontogramaInterativo } from '@/components/odontograma/OdontogramaInterativo'
import { construirHistoricoDentes } from '@/lib/odontogramaHistorico'
import { prontuariosService, orcamentosService } from '@/services/clinica'
import { useAuth } from '@/contexts/AuthContext'

/**
 * Tela própria do odontograma (decisão da usuária): análise geral da boca,
 * com histórico por dente em 1 toque. O registro de novos dados continua na
 * aba do prontuário; aqui é leitura/análise, com registro permitido só ao
 * dentista (admin) pelo próprio histórico do dente.
 */
export const OdontogramaPage: React.FC = () => {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { isAdmin } = useAuth()

  const [paciente, setPaciente] = React.useState<Paciente | null>(null)
  const [prontuarios, setProntuarios] = React.useState<Prontuario[]>([])
  const [orcamentos, setOrcamentos] = React.useState<Orcamento[]>([])
  const [loading, setLoading] = React.useState(true)

  React.useEffect(() => {
    let vivo = true
    if (!id) return
    ;(async () => {
      try {
        const [pac, prontList, orcList] = await Promise.all([
          pacientesService.getById(id),
          prontuariosService.getByPaciente(id),
          orcamentosService.getByPaciente(id),
        ])
        if (!vivo) return
        setPaciente(pac)
        setProntuarios(prontList)
        setOrcamentos(orcList)
      } finally {
        if (vivo) setLoading(false)
      }
    })()
    return () => {
      vivo = false
    }
  }, [id])

  const eventosPorDente = React.useMemo(
    () => construirHistoricoDentes(prontuarios, orcamentos),
    [prontuarios, orcamentos],
  )

  if (loading) {
    return (
      <div className="p-12 text-center bg-white rounded-xl border border-slate-200">
        <div className="w-8 h-8 border-3 border-marca-vermelho border-t-transparent rounded-full animate-spin mx-auto mb-2" />
        <p className="text-xs text-slate-500">Carregando odontograma...</p>
      </div>
    )
  }

  if (!paciente) {
    return (
      <div className="p-8 text-center bg-white rounded-xl border border-slate-200">
        <p className="text-slate-600">Paciente não encontrado.</p>
        <Button onClick={() => navigate('/pacientes')} className="mt-4" variant="outline">
          Voltar para Pacientes
        </Button>
      </div>
    )
  }

  return (
    <div className="space-y-5 pb-16 md:pb-8">
      <div className="flex items-center gap-3 bg-white p-4 rounded-xl shadow-sm border border-slate-200">
        <Button
          variant="ghost"
          size="icon"
          aria-label="Voltar para o prontuário"
          onClick={() => navigate(`/pacientes/${paciente.id}/prontuario`)}
          className="h-8 w-8 text-slate-500 hover:text-slate-900"
        >
          <ArrowLeft className="w-4 h-4" />
        </Button>
        <PacienteAvatar paciente={paciente} className="w-10 h-10" textClassName="text-sm" />
        <div className="min-w-0 flex-1">
          <h1 className="text-lg sm:text-xl font-bold text-slate-900 flex items-center gap-2">
            <IconeDente className="w-5 h-5 sm:w-6 sm:h-6 text-marca-vermelho shrink-0" />
            Odontograma
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 truncate">{paciente.nome}</p>
        </div>
      </div>

      {!isAdmin && (
        <Alert className="bg-slate-50 border-slate-200 text-slate-700 py-2.5">
          <Info className="h-4 w-4 text-slate-500" />
          <AlertDescription className="text-xs">
            Somente leitura: o registro no odontograma é exclusivo do dentista.
          </AlertDescription>
        </Alert>
      )}

      <Card className="border-slate-200 shadow-sm bg-white">
        <CardHeader className="p-4 pb-2">
          <CardTitle className="text-base text-slate-900">Análise geral da boca</CardTitle>
          <CardDescription className="text-xs">
            Toque num dente para ver o histórico dele (procedimento, data e observação). A cor de
            cada dente mostra o estado à primeira vista.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-4 pt-0 overflow-x-auto">
          <OdontogramaInterativo
            eventosPorDente={eventosPorDente}
            podeEditar={isAdmin}
            className="min-w-[640px]"
            onAbrirPlanejamento={(orcamentoId) =>
              navigate(`/orcamentos?pacienteId=${paciente.id}&abrir=${orcamentoId}`)
            }
          />
        </CardContent>
      </Card>
    </div>
  )
}
