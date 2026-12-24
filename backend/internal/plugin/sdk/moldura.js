
// Entre o app (window.parent) e a página do plugin (o iframe de dentro).
// Repassa o primeiro "pronto" e o primeiro "inicio", com a porta; daí em diante os
// dois falam direto por ela. Conta as cargas: a segunda quer dizer que a página
// tentou sair do lugar, e o app fecha o painel.
(function () {
  'use strict'
  var quadro = document.querySelector('iframe')
  var ligado = false
  var cargas = 0
  window.addEventListener('message', function (e) {
    var m = e.data
    if (ligado || !m || m.salinha !== 1) return
    if (e.source === quadro.contentWindow && e.origin === 'null' && m.tipo === 'pronto') {
      window.parent.postMessage({ salinha: 1, tipo: 'pronto' }, '*')
    } else if (e.source === window.parent && m.tipo === 'inicio' && e.ports[0]) {
      ligado = true
      quadro.contentWindow.postMessage(m, '*', [e.ports[0]])
    }
  })
  quadro.addEventListener('load', function () {
    cargas += 1
    if (cargas > 1) window.parent.postMessage({ salinha: 1, tipo: 'saiu' }, '*')
  })
})()
