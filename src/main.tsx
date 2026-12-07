import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.tsx'
import './main.css'

// O selo flutuante "Criado com o Skip" é injetado pelo script externo
// https://goskip.dev/skip.js (carregado no <head> do index.html, onde a
// plataforma exige que a referência permaneça). Antes do React montar,
// guardamos os métodos nativos de criação/adição de nós e, depois da
// montagem, removemos qualquer nó que o script adicione fora do #root
// (badge/branding do Skip). Nada mais é tocado: nós dentro de #root,
// <head>, <style>, <link> e o service worker do PWA são preservados.
;(function () {
  const RAIZ = document.getElementById('root')
  if (!RAIZ) return

  const ehNosso = (no: Node | null | undefined): boolean => {
    if (!no) return true
    return no === RAIZ || RAIZ.contains(no)
  }

  const removerNo = (no: Node) => {
    no?.parentNode?.removeChild(no)
  }

  // Contêineres onde o script externo pode pendurar o badge: <body> e <html>.
  // Nós DENTRO de #root (o app), no <head> (estilos/links) e os próprios
  // <head>/<body> são sempre preservados.
  const podeAbrigar = (pai: Node) => pai === document.body || pai === document.documentElement

  const bloqueiaForaDaRaiz = (original: (no: Node) => Node | void) =>
    function (this: Node, no: Node) {
      if (podeAbrigar(this) && !ehNosso(no)) {
        // O script do Skip insiste em recriar o badge: o nó fora de #root não
        // entra na página (o retorno finge que a operação aconteceu, sem erro).
        return no
      }
      return original.call(this, no)
    }

  const registrar = (alvo: object, nome: 'appendChild' | 'insertBefore' | 'append' | 'prepend') => {
    const original = (alvo as Record<string, undefined | ((...a: never[]) => unknown)>)[nome]
    if (typeof original !== 'function') return
    ;(alvo as Record<string, unknown>)[nome] = bloqueiaForaDaRaiz(function (this: Node, no: Node) {
      return (original as (this: Node, no: Node) => Node | void).call(this, no)
    })
  }
  registrar(Node.prototype, 'appendChild')
  registrar(Node.prototype, 'insertBefore')
  registrar(Element.prototype, 'append')
  registrar(Element.prototype, 'prepend')

  // Remove nós do badge que já tenham entrado na página.
  const limparForaDaRaiz = () => {
    for (const pai of [document.documentElement, document.body]) {
      if (!pai) continue
      for (const no of Array.from(pai.childNodes)) {
        if (no.nodeName === 'HEAD' || no.nodeName === 'BODY') continue
        if (!ehNosso(no)) removerNo(no)
      }
    }
  }

  document.addEventListener('DOMContentLoaded', limparForaDaRaiz)
  window.addEventListener('load', limparForaDaRaiz)

  // O badge pode ser recriado tardiamente (depois do load): observa e remove.
  const observador = new MutationObserver(() => limparForaDaRaiz())
  const observar = () => {
    if (document.body) {
      observador.observe(document.body, { childList: true, subtree: true })
      observador.observe(document.documentElement, { childList: true, subtree: false })
      limparForaDaRaiz()
    }
  }
  observar()
  document.addEventListener('DOMContentLoaded', observar)
})()

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
