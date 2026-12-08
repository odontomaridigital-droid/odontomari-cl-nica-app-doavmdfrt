import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.tsx'
import './main.css'

// O selo flutuante "Criado com o Skip" é injetado pelo script externo
// https://goskip.dev/skip.js (carregado no <head> do index.html, onde a
// plataforma exige que a referência permaneça).
//
// ATENÇÃO — não voltar a interceptar métodos do DOM (appendChild,
// insertBefore, append, prepend) para esconder o selo. Havia aqui um
// wrapper em Node.prototype.insertBefore que aceitava só 1 argumento:
// - quando o pai era document.body e o React chamava insertBefore(no),
//   o Chrome lançava "2 arguments required, but only 1 present";
// - quando o pai era #root, o wrapper repassava original.call(this, no)
//   e descartava a referência, quebrando a reconciliação do React.
// Resultado: tela branca logo após o login (v0.0.283/v0.0.284).
// Se o selo incomodar, resolva por CSS (ver src/main.css), nunca
// sequestrando métodos nativos.

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
