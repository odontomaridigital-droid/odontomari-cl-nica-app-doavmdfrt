import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.tsx'
import './main.css'

// O selo flutuante "Criado com o Skip" é injetado pelo script externo
// https://goskip.dev/skip.js (carregado no <head> do index.html, onde a
// plataforma exige que a referência permaneça).
//
// ATENÇÃO — não interceptar métodos do DOM (appendChild, insertBefore,
// append, prepend) nem bloquear inserções fora de #root: isso quebra a
// reconciliação do React e os portais do Radix/shadcn (diálogos, toasts,
// dropdowns), que são montados no document.body — foi a causa do app
// "não abrir" na v0.0.283. Aqui vai só um MutationObserver observador:
// ele remove EXCLUSIVAMENTE o próprio selo do Skip (identificado pelo id
// "skip-badge", pela classe "skip-badge" ou por um link para goskip.dev
// num elemento fixo de canto), sem tocar em mais nada. A versão atual é
// idempotente e nunca levanta erro.
const SELETOR_SELO =
  '#skip-badge, .skip-badge, [data-skip-badge], [id^="skip-badge"], [id^="skip-badge-"]'

function ehSeloDoSkip(elemento: Element): boolean {
  if (elemento.matches(SELETOR_SELO)) return true
  if (elemento.querySelector(SELETOR_SELO)) return true
  // O selo pode também ser um elemento fixo de canto que contém um link
  // para goskip.dev (o script injeta um <a href="...goskip.dev/...">).
  if (!elemento.querySelector('a[href*="goskip.dev"]')) return false
  const estilo = window.getComputedStyle(elemento)
  return estilo.position === 'fixed'
}

function removerSelos(raiz: ParentNode): void {
  if (!(raiz instanceof Element)) return
  const alvos = new Set<Element>()
  if (ehSeloDoSkip(raiz)) alvos.add(raiz)
  raiz.querySelectorAll(SELETOR_SELO).forEach((el) => alvos.add(el))
  raiz.querySelectorAll('a[href*="goskip.dev"]').forEach((link) => {
    const ancestral = link.closest('body > *')
    if (ancestral && ancestral !== raiz && ehSeloDoSkip(ancestral)) alvos.add(ancestral)
  })
  alvos.forEach((el) => el.remove())
}

function vigiarSeloSkip(): void {
  if (typeof document === 'undefined') return
  const limpar = () => {
    try {
      removerSelos(document.body)
      removerSelos(document.documentElement)
    } catch {
      // nunca deixar o neutralizador quebrar o app
    }
  }
  limpar()
  const observer = new MutationObserver(() => {
    limpar()
  })
  observer.observe(document.body, { childList: true, subtree: true })
}

vigiarSeloSkip()

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
