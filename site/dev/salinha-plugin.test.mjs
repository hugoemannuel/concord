// O SDK num "navegador" de mentira: a página do plugin (window) e o app (parent),
// ligados por um MessageChannel de verdade.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import vm from 'node:vm'

const codigo = readFileSync(new URL('./salinha-plugin.js', import.meta.url), 'utf8')
const TEMA = { modo: 'claro', cores: { fundo: '#fff', texto: '#000' } }
const volta = () => new Promise((r) => setTimeout(r, 5))

function abrir(responder = () => ({ ok: true, resultado: null })) {
  const ouvintes = new Set()
  const estilos = {}
  const chamados = []
  const pedidos = []
  let sair
  const canal = new MessageChannel()
  const parent = { postMessage: (m, alvo) => chamados.push([m, alvo]) }
  const window = {
    parent,
    addEventListener: (tipo, fn) => (tipo === 'pagehide' ? (sair = fn) : ouvintes.add(fn)),
    removeEventListener: (_, fn) => ouvintes.delete(fn)
  }
  const document = { documentElement: { style: { setProperty: (n, v) => (estilos[n] = v) } } }
  const erros = []
  vm.runInNewContext(codigo, {
    window, document, setTimeout, setInterval, clearInterval,
    console: { error: (e) => erros.push(e) }
  })
  canal.port1.onmessage = (e) => {
    pedidos.push(e.data)
    canal.port1.postMessage({ instancia: e.data.instancia, id: e.data.id, ...responder(e.data) })
  }
  const mandar = (e) => [...ouvintes].forEach((fn) => fn(e))
  const iniciar = (source = parent) =>
    mandar({ source, ports: [canal.port2], data: { salinha: 1, tipo: 'inicio', instancia: 'i1', tema: TEMA, permissoes: ['contexto'] } })
  return {
    salinha: window.salinha, window, chamados, pedidos, estilos, erros, iniciar,
    sair: () => sair(),
    evento: (evento, dados, instancia = 'i1') => canal.port1.postMessage({ instancia, evento, dados }),
    fim: () => { canal.port1.close(); canal.port2.close() }
  }
}

test('aperto de mão: chama o app e só aceita a resposta da janela dele', async (t) => {
  const p = abrir()
  t.after(p.fim)
  assert.deepEqual(JSON.parse(JSON.stringify(p.chamados[0])), [{ salinha: 1, tipo: 'pronto' }, '*'])
  p.iniciar({ outra: 'janela' })
  let pronto = false
  p.salinha.pronto.then(() => (pronto = true))
  await volta()
  assert.equal(pronto, false, 'aceitou o início de outra janela')
  p.iniciar()
  assert.deepEqual([...(await p.salinha.pronto).permissoes], ['contexto'])
  assert.equal(p.estilos['--salinha-fundo'], '#fff')
  assert.equal(p.estilos['color-scheme'], 'light')
})

test('o pedido leva a instância e devolve o resultado ou o erro com código', async (t) => {
  const p = abrir((m) =>
    m.metodo === 'contexto'
      ? { ok: true, resultado: { pessoa: { nome: 'Ana' } } }
      : { ok: false, erro: { codigo: 'recusado', mensagem: 'A pessoa não quis enviar.' } }
  )
  t.after(p.fim)
  p.iniciar()
  assert.equal((await p.salinha.contexto()).pessoa.nome, 'Ana')
  assert.equal(p.pedidos[0].instancia, 'i1')
  await assert.rejects(p.salinha.mensagens.enviar('oi'), (e) => e.codigo === 'recusado' && /não quis/.test(e.message))
})

test('mudar relê e tenta de novo quando alguém gravou no meio', async (t) => {
  let versao = 1
  let valor = [1]
  let brigas = 2
  const p = abrir((m) => {
    if (m.metodo === 'armazenamento.ler') return { ok: true, resultado: { valor, versao } }
    if (brigas-- > 0) {
      versao++
      valor = [...valor, 'outra pessoa']
      return { ok: false, erro: { codigo: 'conflito', mensagem: 'mudou' } }
    }
    valor = m.params.valor
    return { ok: true, resultado: { versao: ++versao } }
  })
  t.after(p.fim)
  p.iniciar()
  await p.salinha.armazenamento.mudar('votos', (v) => [...v, 'eu'])
  assert.deepEqual([...valor], [1, 'outra pessoa', 'outra pessoa', 'eu'])
})

test('eventos: a mensagem chega em quem ouve, a de outra instância não, e dá para parar', async (t) => {
  const p = abrir()
  t.after(p.fim)
  p.iniciar()
  const vistas = []
  const parar = p.salinha.mensagens.aoReceber((m) => vistas.push(m.texto))
  await volta()
  assert.equal(p.pedidos[0].metodo, 'mensagens.ouvir')
  p.evento('mensagem', { texto: 'oi' })
  p.evento('mensagem', { texto: 'de outra' }, 'i2')
  await volta()
  parar()
  p.evento('mensagem', { texto: 'depois' })
  await volta()
  assert.deepEqual(vistas, ['oi'])
})

test('aoMudar lê o valor novo só da chave e do escopo pedidos', async (t) => {
  const p = abrir(() => ({ ok: true, resultado: { valor: 7, versao: 2 } }))
  t.after(p.fim)
  p.iniciar()
  await p.salinha.pronto
  const vistos = []
  p.salinha.armazenamento.aoMudar('placar', (v) => vistos.push(v))
  p.evento('armazenamento', { chave: 'outra', de: 'servidor' })
  p.evento('armazenamento', { chave: 'placar', de: 'pessoa' })
  p.evento('armazenamento', { chave: 'placar', de: 'servidor' })
  await volta()
  await volta()
  assert.deepEqual(vistos, [7])
  p.evento('armazenamento', { chave: '*' })
  await volta()
  await volta()
  assert.deepEqual(vistos, [7, 7], 'depois de uma queda, relê')
})

test('saindo da página, conta para o app', (t) => {
  const p = abrir()
  t.after(p.fim)
  p.sair()
  assert.deepEqual(JSON.parse(JSON.stringify(p.chamados.at(-1)[0])), { salinha: 1, tipo: 'saiu' })
})

test('incluir o SDK duas vezes não refaz o objeto', () => {
  const window = { salinha: 'já existe' }
  vm.runInNewContext(codigo, { window })
  assert.equal(window.salinha, 'já existe')
})
