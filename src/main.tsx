import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.tsx'
import './main.css'

// O selo flutuante "Criado com o Skip" (script https://goskip.dev/skip.js, no
// <head> do index.html) é escondido SOMENTE POR CSS — ver o bloco
// "Selo Criado com o Skip" em src/main.css.
//
// HISTÓRICO — não repetir estes dois erros:
//   1) v0.0.283/284: interceptar Node.prototype.appendChild/insertBefore com
//      um wrapper de 1 argumento. O React chama com 2 e o app quebrava
//      ("2 arguments required, but only 1 present") — tela branca após login.
//   2) v0.0.291: varrer o DOM com MutationObserver e remover o que "contém" o
//      selo. O <html> contém o <body>, que contém o selo; a varredura marcava
//      o próprio <html> e o removia — o <body> ia junto e a página ficava sem
//      corpo algum.
//
// Regra: NADA de JS mexendo no DOM aqui. Manter este arquivo só com o mount.

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
