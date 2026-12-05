// Módulo 14 da auditoria funcional: Esterilização (RDC).
// Nível funcional somente: nada de nomes de arquivos, coleções ou código.
// Nomenclatura da usuária: nunca "orçamento" (é Planejamento de Tratamento) e
// nunca "receita" como valor financeiro (é Recebimento).
import type { ModuloAuditoria } from './tipos'

export const doc: ModuloAuditoria = {
  titulo: 'Módulo 14 — Esterilização (RDC)',
  mod: 'modulo-14-esterilizacao',
  secoes: [
    {
      titulo: 'Visão geral e quem acessa',
      paragrafos: [
        'A tela de Esterilização controla o ciclo de esterilização dos instrumentais conforme a exigência da RDC 222: cada pacote montado na clínica é registrado, autoclavado e monitorado com testes de controle, e o app mostra exatamente quais pacotes estão prontos para uso e quais ainda não podem ser usados.',
        'O acesso é liberado para os dois perfis operacionais, Administrador e Recepção, no menu lateral ("Esterilização (RDC)"). A conta somente leitura navega pela tela, mas não grava nada. A tela mostra um contador de alerta quando existem pacotes retidos, para que nenhum material não validado chegue ao paciente.',
        'O fluxo de trabalho é pensado para ser operado no balcão, com poucos toques: montar o pacote, colocá-lo na autoclave, registrar o ciclo, conferir o resultado do teste e liberar para uso.',
      ],
    },
    {
      titulo: 'Tipos de pacote e status do ciclo',
      paragrafos: ['Cada pacote registrado tem um tipo e um status que avançam juntos:'],
      listas: [
        {
          titulo: 'Tipos de pacote',
          itens: [
            'Ensaio biológico — teste de validação do ciclo, monitorado separadamente com leitura de resultado laboratorial.',
            'Soro fisiológico — controle indicador do processo por lote.',
            'Teste de Bowie & Dick — controle de penetração de vapor em pacotes de roupa/peneira.',
            'Caixa de instrumentais — pacote real de material clínico a ser liberado para uso.',
          ],
        },
        {
          titulo: 'Status do ciclo',
          itens: [
            'Na autoclave: pacote registrado e dentro do ciclo, ainda não liberado.',
            'Retido: pacote aguardando aprovação do monitoramento — não pode ser usado.',
            'Aprovado: monitoramento sem falha, pacote liberado para uso clínico.',
            'Descartado: monitoramento com falha (indicador vaza/cor errada) — pacote reprocessado ou descartado.',
          ],
        },
      ],
    },
    {
      titulo: 'Fluxo de uso real',
      paragrafos: [
        'Em "Novo registro", a recepção escolhe o tipo de pacote (ensaio biológico, soro fisiológico, Bowie & Dick ou caixa de instrumentais), informa o número do lote e a data, e o registro entra na lista com status inicial "Na autoclave".',
        'Depois do ciclo, a mesma linha é usada para registrar o monitoramento: escolher o resultado do teste (aprovado ou com falha), a data do monitoramento e quem registrou. Aprovar muda o status para "Aprovado" e o pacote passa a contar como disponível; apontar falha muda para "Descartado" e pede o reprocessamento.',
        'Se um pacote está montado mas sem monitoramento concluído, ele aparece como "Retido" e a tela alerta para não usar. O histórico da lista fica em ordem do mais recente para o mais antigo, e tudo o que foi registrado pode ser consultado depois para comprovar o controle nos dias de fiscalização.',
      ],
    },
    {
      titulo: 'Etiqueta de identificação',
      paragrafos: [
        'A tela gera etiquetas de identificação dos pacotes prontas para impressão, com o número do lote, a data do ciclo e a identificação da clínica — é ela que fica colada no pacote levado à autoclave, garantindo o rastreio de qual caixa é qual.',
      ],
    },
  ],
}
