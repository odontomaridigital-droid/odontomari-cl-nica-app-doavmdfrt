import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.tsx'
import './main.css'

// Sobre o selo "Criado com o Skip":
// o script https://goskip.dev/skip.js (carregado no <head> do index.html,
// onde a plataforma exige que a referência permaneça) injeta um
// div#skip-badge fixo no canto inferior direito. Ele é escondido
// EXCLUSIVAMENTE por CSS (ver "Selo" em src/main.css).
//
// NÃO fazer nada disso aqui, nunca mais:
//  - interceptar appendChild/insertBefore/append/prepend (quebra a
//    reconciliação do React e os portais do Radix -> app não abre);
//  - varrer o DOM com querySelector/matches e chamar .remove() em
//    candidatos: o <html> contém o selo, então qualquer teste de
//    "meu descendente tem o selo" marca o próprio <html> e o remove —
//    e o <body> vai junto, deixando a página em tela branca.
// Esconder por CSS não mexe no DOM e não tem como derrubar o app.

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
