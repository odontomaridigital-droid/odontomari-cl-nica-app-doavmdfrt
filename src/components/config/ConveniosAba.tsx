import React, { useEffect, useState } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { conveniosService } from '@/services/clinica'
import { Convenio } from '@/types'
import { useToast } from '@/hooks/use-toast'

/**
 * Aba "Convênios" em Configurações — cadastro próprio de convênios (coleção
 * convenios), não texto solto. Nome + ativo/inativo. A lista inicial
 * (Particular + principais convênios) vem pré-cadastrada na migração 0074.
 */
const ConveniosAba: React.FC = () => {
  const { toast } = useToast()
  const [convenios, setConvenios] = useState<Convenio[]>([])
  const [nome, setNome] = useState('')
  const [carregando, setCarregando] = useState(true)
  const [salvando, setSalvando] = useState(false)

  const carregar = async () => {
    setCarregando(true)
    try {
      setConvenios(await conveniosService.getAll(false))
    } catch (err: any) {
      toast({
        title: 'Erro ao carregar convênios',
        description: err.message || 'Tente novamente.',
        variant: 'destructive',
      })
    } finally {
      setCarregando(false)
    }
  }

  useEffect(() => {
    carregar()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleCriar = async (e: React.FormEvent) => {
    e.preventDefault()
    const n = nome.trim()
    if (!n) return
    setSalvando(true)
    try {
      await conveniosService.create(n)
      setNome('')
      await carregar()
    } catch (err: any) {
      toast({
        title: 'Erro ao criar convênio',
        description: err.message || 'Não foi possível criar o convênio.',
        variant: 'destructive',
      })
    } finally {
      setSalvando(false)
    }
  }

  const handleAlternarAtivo = async (c: Convenio) => {
    try {
      await conveniosService.update(c.id, { ativo: !c.ativo })
      await carregar()
    } catch (err: any) {
      toast({
        title: 'Erro ao atualizar convênio',
        description: err.message || 'Não foi possível atualizar.',
        variant: 'destructive',
      })
    }
  }

  return (
    <Card className="border-slate-200 bg-white shadow-sm">
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">Convênios</CardTitle>
        <CardDescription className="text-xs">
          Lista usada no cadastro do paciente (bloco Convênio). Inativos não aparecem na lista do
          cadastro, mas continuam nos pacientes já vinculados. Não existe opção "Não informado":
          paciente sem convênio é Particular.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <form onSubmit={handleCriar} className="flex flex-col sm:flex-row gap-2 sm:items-end">
          <div className="flex-1">
            <Label htmlFor="novo-convenio" className="text-xs">
              Novo convênio
            </Label>
            <Input
              id="novo-convenio"
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              placeholder="Nome do convênio (ex.: Unimax)"
              className="mt-1 text-xs sm:text-sm"
              autoComplete="off"
            />
          </div>
          <Button
            type="submit"
            size="sm"
            disabled={salvando || !nome.trim()}
            className="text-xs bg-marca-vermelho hover:bg-marca-vermelho-escuro text-white"
          >
            {salvando ? 'Criando...' : 'Adicionar'}
          </Button>
        </form>

        {carregando ? (
          <p className="text-xs text-slate-500">Carregando...</p>
        ) : convenios.length === 0 ? (
          <p className="text-xs text-slate-500">Nenhum convênio cadastrado ainda.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {convenios.map((c) => (
              <li key={c.id} className="flex items-center justify-between gap-3 py-2">
                <span className="text-xs sm:text-sm text-slate-700">{c.nome}</span>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-slate-500">
                    {c.ativo ? 'Ativo' : 'Inativo'}
                  </span>
                  <Switch
                    checked={c.ativo}
                    onCheckedChange={() => handleAlternarAtivo(c)}
                    aria-label={`Ativar ou inativar o convênio ${c.nome}`}
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}

export default ConveniosAba
