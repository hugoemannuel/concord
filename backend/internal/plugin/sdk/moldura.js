
// Entre o app (window.parent) e a página do plugin (o iframe de dentro).
// Repassa o primeiro "pronto" e o primeiro "inicio", com a porta; daí em diante os
// dois falam direto por ela. A página que sai do lugar fecha o painel: o SDK conta
// ("saiu"), e a segunda carga do iframe também, se a página não quiser contar.
(function () {
  'use strict'
  var quadro = document.querySelector('iframe')
  var ligado = false
  var cargas = 0
  function avisar(tipo) {
    window.parent.postMessage({ salinha: 1, tipo: tipo }, '*')
  }
  window.addEventListener('message', function (e) {
    var m = e.data
    if (!m || m.salinha !== 1) return
    if (e.source === quadro.contentWindow && e.origin === 'null') {
      if (m.tipo === 'saiu' || (m.tipo === 'pronto' && !ligado)) avisar(m.tipo)
    } else if (e.source === window.parent && m.tipo === 'inicio' && e.ports[0] && !ligado) {
      ligado = true
      quadro.contentWindow.postMessage(m, '*', [e.ports[0]])
    }
  })
  quadro.addEventListener('load', function () {
    cargas += 1
    if (cargas > 1) avisar('saiu')
  })
})()
