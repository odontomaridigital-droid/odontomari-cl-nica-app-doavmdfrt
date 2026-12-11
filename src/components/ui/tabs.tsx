/* Tabs Component primitives - A component that displays a tabs (a component that displays a list of selectable tabs) - from shadcn/ui (exposes Tabs, TabsList, TabsTrigger, TabsContent) */
import * as React from 'react'
import * as TabsPrimitive from '@radix-ui/react-tabs'

import { cn } from '@/lib/utils'

const Tabs = TabsPrimitive.Root

/**
 * Barra de abas.
 *
 * REGRA (11/12/2026): a barra NUNCA corta aba. Quebra de linha em TODAS as
 * larguras e rolagem horizontal como rede de segurança.
 *
 * Antes existia um bloco `sm:` que desfazia a quebra (`sm:inline-flex
 * sm:flex-nowrap sm:h-10 sm:overflow-x-visible`): no celular as abas quebravam
 * e apareciam todas, mas de 768 px pra cima viravam uma linha só, presa na
 * largura do container e sem rolagem visível. Medido em 11/12/2026 no
 * prontuário (10 abas, 1.299 px de conteúdo): 7 abas fora da tela em 768 px e
 * 2 fora em 1.440 px; Configurações (13 abas) sofria do mesmo jeito.
 *
 * O bloco `sm:` saiu inteiro. Sobrou uma barra só, que quebra linha e, se
 * ainda faltar espaço, rola. Nada de altura fixa (`sm:h-10`): com duas linhas
 * de abas a altura tem de crescer.
 */
const TabsList = React.forwardRef<
  React.ElementRef<typeof TabsPrimitive.List>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.List>
>(({ className, ...props }, ref) => (
  <TabsPrimitive.List
    ref={ref}
    className={cn(
      'flex w-full flex-wrap h-auto items-center justify-start gap-1 overflow-x-auto max-w-full',
      'rounded-md bg-muted p-1 text-muted-foreground',
      className,
    )}
    {...props}
  />
))
TabsList.displayName = TabsPrimitive.List.displayName

const TabsTrigger = React.forwardRef<
  React.ElementRef<typeof TabsPrimitive.Trigger>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.Trigger>
>(({ className, ...props }, ref) => (
  <TabsPrimitive.Trigger
    ref={ref}
    className={cn(
      'inline-flex items-center justify-center rounded-sm px-3 py-1.5 text-xs sm:text-sm font-medium whitespace-normal sm:whitespace-nowrap ring-offset-background transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 data-[state=active]:bg-background data-[state=active]:text-foreground data-[state=active]:shadow-sm',
      className,
    )}
    {...props}
  />
))
TabsTrigger.displayName = TabsPrimitive.Trigger.displayName

const TabsContent = React.forwardRef<
  React.ElementRef<typeof TabsPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.Content>
>(({ className, ...props }, ref) => (
  <TabsPrimitive.Content
    ref={ref}
    className={cn(
      'mt-2 ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
      className,
    )}
    {...props}
  />
))
TabsContent.displayName = TabsPrimitive.Content.displayName

export { Tabs, TabsList, TabsTrigger, TabsContent }
