// Q3 (Fase 3) — App mais leve: as telas viram chunks separados, carregados sob
// demanda (React.lazy + Suspense). A rota / (painel) e o NotFound ficam no
// bundle principal para carregamento imediato; o login já é carregado pelo
// Layout, que o chama quando não há sessão.
import { lazy, Suspense, useEffect } from 'react'
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { Toaster } from '@/components/ui/toaster'
import { Toaster as Sonner } from '@/components/ui/sonner'
import { TooltipProvider } from '@/components/ui/tooltip'
import { AuthProvider } from '@/contexts/AuthContext'
import Layout from './components/Layout'
import { IndicadorOffline } from './components/IndicadorOffline'
import Index from './pages/Index'
import NotFound from './pages/NotFound'

const AgendaPage = lazy(() => import('./pages/Agenda').then((m) => ({ default: m.AgendaPage })))
const NovoAgendamentoPage = lazy(() =>
  import('./pages/NovoAgendamento').then((m) => ({ default: m.NovoAgendamentoPage })),
)
const PacientesPage = lazy(() =>
  import('./pages/Pacientes').then((m) => ({ default: m.PacientesPage })),
)
const ProntuarioPage = lazy(() =>
  import('./pages/Prontuario').then((m) => ({ default: m.ProntuarioPage })),
)
const OdontogramaPage = lazy(() =>
  import('./pages/Odontograma').then((m) => ({ default: m.OdontogramaPage })),
)
const OrcamentosPage = lazy(() =>
  import('./pages/Orcamentos').then((m) => ({ default: m.OrcamentosPage })),
)
const LembretesPage = lazy(() =>
  import('./pages/Lembretes').then((m) => ({ default: m.LembretesPage })),
)
const OportunidadesPage = lazy(() =>
  import('./pages/Oportunidades').then((m) => ({ default: m.OportunidadesPage })),
)
const MarketingPage = lazy(() =>
  import('./pages/Marketing').then((m) => ({ default: m.MarketingPage })),
)
const ConfiguracoesPage = lazy(() =>
  import('./pages/Configuracoes').then((m) => ({ default: m.ConfiguracoesPage })),
)
const LogsPage = lazy(() => import('./pages/Logs').then((m) => ({ default: m.LogsPage })))
const ImportacaoPage = lazy(() =>
  import('./pages/Importacao').then((m) => ({ default: m.ImportacaoPage })),
)
const EsterilizacaoPage = lazy(() =>
  import('./pages/Esterilizacao').then((m) => ({ default: m.EsterilizacaoPage })),
)
const RecibosPage = lazy(() => import('./pages/Recibos').then((m) => ({ default: m.RecibosPage })))
const FinanceiroReceberPage = lazy(() =>
  import('./pages/FinanceiroReceber').then((m) => ({ default: m.FinanceiroReceberPage })),
)
const FinanceiroPagarPage = lazy(() =>
  import('./pages/FinanceiroPagar').then((m) => ({ default: m.FinanceiroPagarPage })),
)
const FinanceiroFluxoPage = lazy(() =>
  import('./pages/FinanceiroFluxo').then((m) => ({ default: m.FinanceiroFluxoPage })),
)
const FinanceiroDashboardPage = lazy(() =>
  import('./pages/FinanceiroDashboard').then((m) => ({ default: m.FinanceiroDashboardPage })),
)
const MinhaContaPage = lazy(() =>
  import('./pages/MinhaConta').then((m) => ({ default: m.MinhaContaPage })),
)
const AuditoriaPage = lazy(() =>
  import('./pages/Auditoria').then((m) => ({ default: m.AuditoriaPage })),
)
const ResetPasswordPage = lazy(() =>
  import('./pages/ResetPassword').then((m) => ({ default: m.ResetPasswordPage })),
)
const PedidoExamePublicoPage = lazy(() =>
  import('./pages/PedidoExamePublico').then((m) => ({ default: m.default })),
)

// Título padrão/base do app: a marca Odontomari em todas as telas. Nenhuma tela sobrescreve
// document.title hoje, mas este guarda aplica o título a cada troca de rota caso algo passe a fazê-lo.
const TITULO_BASE = 'Odontomari — Clínica Odontológica em Americana/SP'

// Fallback do Suspense: enquanto um chunk de tela chega, mostra um "carregando"
// centrado — leve, sem depender de nenhum componente de tela.
const CarregandoTela = () => (
  <div className="min-h-dvh flex items-center justify-center bg-slate-50" role="status">
    <div className="flex flex-col items-center gap-3">
      <div className="w-8 h-8 border-4 border-marca-vermelho border-t-transparent rounded-full animate-spin" />
      <p className="text-xs text-slate-500">Carregando tela...</p>
    </div>
  </div>
)

const TituloDaRota = () => {
  const location = useLocation()
  useEffect(() => {
    document.title = TITULO_BASE
  }, [location.pathname])
  return null
}

const App = () => (
  <BrowserRouter>
    <TituloDaRota />
    <AuthProvider>
      <TooltipProvider>
        <IndicadorOffline />
        <Toaster />
        <Sonner />
        <Suspense fallback={<CarregandoTela />}>
          <Routes>
            <Route element={<Layout />}>
              <Route path="/" element={<Index />} />
              <Route path="/agenda" element={<AgendaPage />} />
              <Route path="/novo-agendamento" element={<NovoAgendamentoPage />} />
              <Route path="/pacientes" element={<PacientesPage />} />
              <Route path="/pacientes/:id/prontuario" element={<ProntuarioPage />} />
              <Route path="/pacientes/:id/odontograma" element={<OdontogramaPage />} />
              <Route path="/orcamentos" element={<OrcamentosPage />} />
              <Route path="/financeiro" element={<FinanceiroDashboardPage />} />
              <Route path="/financeiro/receber" element={<FinanceiroReceberPage />} />
              <Route path="/financeiro/pagar" element={<FinanceiroPagarPage />} />
              <Route path="/financeiro/fluxo" element={<FinanceiroFluxoPage />} />
              <Route path="/lembretes" element={<LembretesPage />} />
              <Route path="/oportunidades" element={<OportunidadesPage />} />
              <Route path="/marketing" element={<MarketingPage />} />
              <Route path="/configuracoes" element={<ConfiguracoesPage />} />
              <Route path="/importacao" element={<ImportacaoPage />} />
              <Route path="/esterilizacao" element={<EsterilizacaoPage />} />
              <Route path="/recibos" element={<RecibosPage />} />
              <Route path="/logs" element={<LogsPage />} />
              <Route path="/minha-conta" element={<MinhaContaPage />} />
              <Route path="/auditoria" element={<AuditoriaPage />} />
            </Route>
            <Route path="/reset-password" element={<ResetPasswordPage />} />
            {/* Link público do pedido de exame (sem login, fora do Layout):
                redireciona para a rota /p/{codigo} do BACKEND, que serve o PDF.
                Sem esta rota, o host de frontend estático caía no 404 do app. */}
            <Route path="/p/:codigo" element={<PedidoExamePublicoPage />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </TooltipProvider>
    </AuthProvider>
  </BrowserRouter>
)

export default App
