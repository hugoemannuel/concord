/*
 * SDK de plugins da Salinha. Cria o objeto global `salinha`.
 *
 * Plugin guardado na Salinha: já vem na página, não inclua nada.
 * Página no seu endereço: inclua com uma tag script comum (sem type="module") apontando para
 * https://salinha.bhrx.com.br/dev/salinha-plugin.js
 *
 * O SDK só pede; quem decide é o app, conforme as permissões do plugin e o que
 * a pessoa aceitou. Cópia servida pelo backend: internal/plugin/sdk (um teste
 * confere que as duas são iguais). Aqui não pode aparecer a tag de fechar script,
 * nem em comentário: a cópia vai embutida na página e seria cortada nela.
 */
(function () {
  'use strict'
  if (window.salinha) return

  var PROTOCOLO = 1
  var ESPERA_MS = 300
  var TENTATIVAS = 30
  var TEMA_PADRAO = {
    modo: 'escuro',
    cores: {
      fundo: '#1a1a1e',
      cartao: '#242429',
      texto: '#efeff1',
      'texto-fraco': '#96979e',
      borda: 'rgba(151, 151, 159, 0.2)',
      destaque: '#5865f2',
      'destaque-texto': '#ffffff',
      sucesso: '#45a366',
      perigo: '#ffa09b'
    }
  }

  var porta = null
  var instancia = null
  var tema = TEMA_PADRAO
  var permissoes = []
  var proximoId = 1
  var pedidos = new Map()
  var ouvintes = { mensagem: [], armazenamento: [], tema: [] }

  function erro(codigo, mensagem) {
    var e = new Error(mensagem)
    e.codigo = codigo
    return e
  }

  function aplicarTema(novo) {
    tema = novo
    var raiz = document.documentElement
    if (!raiz) return
    raiz.style.setProperty('color-scheme', novo.modo === 'claro' ? 'light' : 'dark')
    Object.keys(novo.cores).forEach(function (nome) {
      raiz.style.setProperty('--salinha-' + nome, novo.cores[nome])
    })
  }

  function avisar(evento, dados) {
    ;(ouvintes[evento] || []).slice().forEach(function (fn) {
      try {
        fn(dados)
      } catch (e) {
        console.error(e)
      }
    })
  }

  function ouvir(evento, fn) {
    if (typeof fn !== 'function') throw erro('parametro_invalido', 'Passe uma função.')
    ouvintes[evento].push(fn)
    return function () {
      ouvintes[evento] = ouvintes[evento].filter(function (f) {
        return f !== fn
      })
    }
  }

  function receber(e) {
    var m = e.data
    if (!m || m.instancia !== instancia) return
    if (m.evento) {
      if (m.evento === 'tema') aplicarTema(m.dados)
      avisar(m.evento, m.dados)
      return
    }
    var pedido = pedidos.get(m.id)
    if (!pedido) return
    pedidos.delete(m.id)
    if (m.ok) pedido.resolver(m.resultado)
    else pedido.recusar(erro(m.erro.codigo, m.erro.mensagem))
  }

  var pronto = new Promise(function (resolver, recusar) {
    var tentativas = 0
    function chamar() {
      window.parent.postMessage({ salinha: PROTOCOLO, tipo: 'pronto' }, '*')
    }
    var relogio = setInterval(function () {
      tentativas += 1
      if (tentativas < TENTATIVAS) return chamar()
      clearInterval(relogio)
      recusar(erro('fora_da_salinha', 'Este plugin só funciona dentro da Salinha.'))
    }, ESPERA_MS)

    window.addEventListener('message', function aoIniciar(e) {
      var m = e.data
      if (e.source !== window.parent || !m || m.salinha !== PROTOCOLO || m.tipo !== 'inicio') return
      window.removeEventListener('message', aoIniciar)
      clearInterval(relogio)
      porta = e.ports[0]
      instancia = m.instancia
      permissoes = m.permissoes
      porta.onmessage = receber
      aplicarTema(m.tema)
      resolver({ permissoes: permissoes.slice() })
    })
    chamar()
  })
  // Quem não usa `pronto` não vê erro solto no console fora da Salinha.
  pronto.catch(function () {})

  function pedir(metodo, params) {
    return pronto.then(function () {
      return new Promise(function (resolver, recusar) {
        var id = proximoId++
        pedidos.set(id, { resolver: resolver, recusar: recusar })
        porta.postMessage({ instancia: instancia, id: id, metodo: metodo, params: params || {} })
      })
    })
  }

  function escopo(opcoes) {
    return opcoes && opcoes.de === 'pessoa' ? 'pessoa' : 'servidor'
  }

  function lerComVersao(chave, de) {
    return pedir('armazenamento.ler', { chave: chave, de: de })
  }

  var armazenamento = {
    ler: function (chave, opcoes) {
      return lerComVersao(chave, escopo(opcoes)).then(function (r) {
        return r.valor
      })
    },
    gravar: function (chave, valor, opcoes) {
      return pedir('armazenamento.gravar', { chave: chave, valor: valor, de: escopo(opcoes) }).then(function () {})
    },
    apagar: function (chave, opcoes) {
      return pedir('armazenamento.apagar', { chave: chave, de: escopo(opcoes) }).then(function () {})
    },
    // Lê, muda e grava sem perder o que outra pessoa gravou no meio.
    mudar: function (chave, mudar, opcoes) {
      var de = escopo(opcoes)
      function tentar(restantes) {
        return lerComVersao(chave, de)
          .then(function (r) {
            return Promise.resolve(mudar(r.valor)).then(function (novo) {
              return pedir('armazenamento.gravar', { chave: chave, valor: novo, de: de, versao: r.versao }).then(function () {
                return novo
              })
            })
          })
          .catch(function (e) {
            if (e.codigo !== 'conflito' || restantes === 0) throw e
            return new Promise(function (r) {
              setTimeout(r, 50 + Math.random() * 250)
            }).then(function () {
              return tentar(restantes - 1)
            })
          })
      }
      return tentar(6)
    },
    aoMudar: function (chave, fn, opcoes) {
      var de = escopo(opcoes)
      return ouvir('armazenamento', function (d) {
        // '*': o app voltou de uma queda e pode ter perdido mudanças.
        if (d.chave !== '*' && (d.chave !== chave || d.de !== de)) return
        armazenamento.ler(chave, { de: de }).then(fn, function (e) {
          console.error(e)
        })
      })
    }
  }

  aplicarTema(TEMA_PADRAO)

  // Um link sem querer, um formulário: o app fecha o painel em vez de ficar em branco.
  window.addEventListener('pagehide', function () {
    window.parent.postMessage({ salinha: PROTOCOLO, tipo: 'saiu' }, '*')
  })

  window.salinha = Object.freeze({
    pronto: pronto,
    get tema() {
      return tema
    },
    aoMudarTema: function (fn) {
      return ouvir('tema', fn)
    },
    contexto: function () {
      return pedir('contexto')
    },
    mensagens: Object.freeze({
      enviar: function (texto) {
        return pedir('mensagens.enviar', { texto: texto })
      },
      aoReceber: function (fn) {
        var parar = ouvir('mensagem', fn)
        pedir('mensagens.ouvir').catch(function (e) {
          console.error(e)
        })
        return parar
      }
    }),
    armazenamento: Object.freeze(armazenamento),
    aviso: function (texto, tipo) {
      return pedir('aviso', { texto: texto, tipo: tipo || 'info' })
    },
    tamanho: function (medidas) {
      return pedir('tamanho', medidas)
    }
  })
})()
