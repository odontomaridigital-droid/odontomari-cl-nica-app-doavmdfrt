import { useEffect } from 'react'
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { Toaster } from '@/components/ui/toaster'
import { Toaster as Sonner } from '@/components/ui/sonner'
import { TooltipProvider } from '@/components/ui/tooltip'
import { AuthProvider } from '@/contexts/AuthContext'
import Layout from './components/Layout'
import { IndicadorOffline } from './components/IndicadorOffline'
import Index from './pages/Index'
import { AgendaPage } from './pages/Agenda'
import { NovoAgendamentoPage } from './pages/NovoAgendamento'
import { PacientesPage } from './pages/Pacientes'
import { ProntuarioPage } from './pages/Prontuario'
import { OdontogramaPage } from './pages/Odontograma'
import { OrcamentosPage } from './pages/Orcamentos'
import { LembretesPage } from './pages/Lembretes'
import { OportunidadesPage } from './pages/Oportunidades'
import { MarketingPage } from './pages/Marketing'
import { ConfiguracoesPage } from './pages/Configuracoes'
import { LogsPage } from './pages/Logs'
import { ImportacaoPage } from './pages/Importacao'
import { EsterilizacaoPage } from './pages/Esterilizacao'
import { RecibosPage } from './pages/Recibos'
import { FinanceiroReceberPage } from './pages/FinanceiroReceber'
import { FinanceiroPagarPage } from './pages/FinanceiroPagar'
import { FinanceiroFluxoPage } from './pages/FinanceiroFluxo'
import { FinanceiroDashboardPage } from './pages/FinanceiroDashboard'
import { MinhaContaPage } from './pages/MinhaConta'
import { AuditoriaPage } from './pages/Auditoria'
import { ResetPasswordPage } from './pages/ResetPassword'
import NotFound from './pages/NotFound'

// Título padrão/base do app: a marca Odontomari em todas as telas. Nenhuma tela sobrescreve
// document.title hoje, mas este guarda aplica o título a cada troca de rota caso algo passe a fazê-lo.
const TITULO_BASE = 'Odontomari — Clínica Odontológica em Americana/SP'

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
          <Route path="*" element={<NotFound />} />
        </Routes>
      </TooltipProvider>
    </AuthProvider>
  </BrowserRouter>
)

export default App
