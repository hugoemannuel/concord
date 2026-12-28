import { MessageChannel as NodeChannel, type MessagePort as NodePort } from 'node:worker_threads'
import type { PluginPermission } from '../permissions'
import type { PluginFrameSpec } from '../pluginFrame'
import { createBridge, type Bridge } from './bridge'
import { hostPageHtml } from './hostPage'
import type { PluginHost } from './methods'
import type { StartMessage } from './protocol'

const theme = { modo: 'escuro' as const, cores: {} }
const OUTSIDE: PluginFrameSpec = { src: 'https://site.test/p', sandbox: 'allow-scripts', origin: 'null', frameSrc: 'https:' }
const HOSTED: PluginFrameSpec = { src: 'https://srv.test/api/plugin-pages/a', sandbox: 'allow-scripts allow-same-origin', origin: 'https://srv.test', frameSrc: 'https://srv.test' }

function fakeHost(over: Partial<PluginHost> = {}): PluginHost {
  return {
    context: () => ({ servidor: { id: 's', nome: 'S' }, canal: { id: 'c', nome: 'geral' }, pessoa: { id: 'p', nome: 'Ana' } }),
    sendMessage: jest.fn(async () => ({ id: 'm1' })),
    read: jest.fn(async () => ({ valor: 1, versao: 1 })),
    write: jest.fn(async () => ({ versao: 2 })),
    remove: jest.fn(async () => undefined),
    notice: jest.fn(),
    resize: jest.fn(),
    ...over
  }
}

interface PageOptions {
  host?: PluginHost
  spec?: PluginFrameSpec
  title?: string
  onLeft?: () => void
  onLoad?: () => void
}

const open: { bridge: Bridge; ports: NodePort[] }[] = []

/** O HTML de verdade da página hospedeira rodando numa janela de mentira, com o plugin do outro lado de uma porta de verdade. */
function page(permissions: PluginPermission[], { host = fakeHost(), spec = OUTSIDE, title = 'Enquete', onLeft, onLoad }: PageOptions = {}) {
  const start: StartMessage = { salinha: 1, tipo: 'inicio', instancia: 'i-1', tema: theme, permissoes: permissions }
  const html = hostPageHtml({ title, spec, start })
  const data = /<script id="dados" type="application\/json">(.*?)<\/script>/s.exec(html)![1]
  const script = /<script>(.*)<\/script>/s.exec(html)![1]

  const ports: NodePort[] = []
  const got: { msg: StartMessage; port: NodePort }[] = []
  const heard: Record<string, unknown>[] = []
  const waiting = new Map<unknown, (reply: Record<string, unknown>) => void>()
  const toApp: string[] = []
  const frame = {
    postMessage: (msg: StartMessage, _to: string, sent: NodePort[]) => {
      got.push({ msg, port: sent[0] })
      ports.push(sent[0])
      sent[0].on('message', (reply: Record<string, unknown>) => {
        heard.push(reply)
        waiting.get(reply.id)?.(reply)
      })
    }
  }
  let onMessage: (e: unknown) => void = () => undefined
  let onFrameLoad: () => void = () => undefined
  const attributes: Record<string, unknown> = {}
  const iframe = {
    contentWindow: frame,
    setAttribute: (name: string, value: string) => (attributes[name] = value),
    addEventListener: (_: string, fn: () => void) => (onFrameLoad = fn)
  } as Record<string, unknown>
  const window: Record<string, unknown> = {
    ReactNativeWebView: {
      postMessage: (raw: string) => {
        toApp.push(raw)
        bridge.receive(raw)
      }
    },
    addEventListener: (_: string, fn: (e: unknown) => void) => (onMessage = fn)
  }
  const appended = jest.fn()
  const document = { getElementById: () => ({ textContent: data }), createElement: () => iframe, body: { appendChild: appended } }

  class Channel {
    port1: NodePort
    port2: NodePort
    constructor() {
      const { port1, port2 } = new NodeChannel()
      ports.push(port1)
      // A porta do Node entrega em `message`; a do navegador, em `onmessage`.
      Object.defineProperty(port1, 'onmessage', { set: (fn: (e: { data: unknown }) => void) => void port1.on('message', (value: unknown) => fn({ data: value })) })
      this.port1 = port1
      this.port2 = port2
    }
  }
  const run = (code: string): void => {
    new Function('window', 'document', 'crypto', 'MessageChannel', code)(window, document, globalThis.crypto ?? jest.requireActual<{ webcrypto: Crypto }>('node:crypto').webcrypto, Channel)
  }
  const bridge = createBridge({ instance: 'i-1', permissions, host, run, onLeft, onLoad })
  open.push({ bridge, ports })
  run(script)

  let id = 0
  return {
    bridge,
    html,
    heard,
    toApp,
    iframe,
    attributes,
    appended,
    load: () => onFrameLoad(),
    start: () => got[0]?.msg,
    starts: () => got.length,
    port: () => got[0].port,
    /** O iframe também enxerga window.ReactNativeWebView no Android: é por aqui que ele tentaria furar. */
    forge: (raw: string) => bridge.receive(raw),
    hello: (over = {}) => onMessage({ source: frame, origin: spec.origin, data: { salinha: 1, tipo: 'pronto' }, ...over }),
    ask: (metodo: string, params?: unknown) => {
      const mine = ++id
      const reply = new Promise<Record<string, unknown>>((r) => waiting.set(mine, r))
      got[0].port.postMessage({ instancia: 'i-1', id: mine, metodo, params })
      return reply
    }
  }
}

const erro = (r: Record<string, unknown>): unknown => (r.erro as { codigo?: string } | undefined)?.codigo
const tick = (): Promise<void> => new Promise((r) => setTimeout(r, 30))

afterEach(() =>
  open.splice(0).forEach(({ bridge, ports }) => {
    bridge.dispose()
    ports.forEach((p) => p.close())
  })
)

describe('página hospedeira', () => {
  it('manda a chave antes de o iframe existir e isola o iframe', () => {
    const p = page([])
    expect(p.toApp).toEqual([expect.stringMatching(/^chave:[0-9a-f]{48}$/)])
    expect(p.attributes).toEqual({ sandbox: 'allow-scripts', referrerpolicy: 'no-referrer' })
    expect(p.iframe.src).toBe('https://site.test/p')
    expect(p.appended).toHaveBeenCalledTimes(1)
  })

  it('a política só deixa rodar o nosso código e abrir o endereço do plugin', () => {
    const policy = (spec: PluginFrameSpec) => /Content-Security-Policy" content="([^"]*)"/.exec(page([], { spec }).html)![1]
    expect(policy(HOSTED)).toContain("default-src 'none'")
    expect(policy(HOSTED)).toContain('frame-src https://srv.test;')
    expect(policy(OUTSIDE)).toContain('frame-src https:;')
  })

  it('nome do plugin com código dentro continua sendo só o nome', () => {
    const title = '</script><script>alert(1)</script>\u2028'
    const p = page([], { title })
    expect(p.html).not.toContain('<script>alert')
    expect(p.iframe.title).toBe(title)
  })

  it('conta quando o iframe carregou', () => {
    const onLoad = jest.fn()
    const p = page([], { onLoad })
    p.load()
    expect(onLoad).toHaveBeenCalledTimes(1)
  })
})

describe('aperto de mão', () => {
  it('só responde à janela do iframe, de origem opaca, com o "pronto" certo', () => {
    const p = page([])
    p.hello({ source: {} })
    p.hello({ source: null })
    p.hello({ origin: 'https://app-salinha.bhrx.com.br' })
    p.hello({ origin: 'https://site.test' })
    p.hello({ data: { salinha: 2, tipo: 'pronto' } })
    p.hello({ data: 'pronto' })
    p.hello({ data: null })
    expect(p.starts()).toBe(0)
    p.hello()
    expect(p.starts()).toBe(1)
    expect(p.start()?.permissoes).toEqual([])
  })

  it('guardado na Salinha: só a moldura do servidor fala, e ela conta quando a página sai', () => {
    const onLeft = jest.fn()
    const p = page([], { spec: HOSTED, onLeft })
    p.hello({ origin: 'null' })
    p.hello({ origin: 'null', data: { salinha: 1, tipo: 'saiu' } })
    expect(p.starts()).toBe(0)
    expect(onLeft).not.toHaveBeenCalled()
    p.hello()
    expect(p.starts()).toBe(1)
    p.hello({ data: { salinha: 1, tipo: 'saiu' } })
    expect(onLeft).toHaveBeenCalledTimes(1)
  })

  it('o segundo "pronto" (o iframe foi para outra página) não ganha conversa', () => {
    const p = page(['contexto'])
    p.hello()
    p.hello()
    expect(p.starts()).toBe(1)
  })

  it('não manda nada da conta no início', () => {
    const p = page(['contexto'])
    p.hello()
    expect(Object.keys(p.start() ?? {}).sort()).toEqual(['instancia', 'permissoes', 'salinha', 'tema', 'tipo'])
  })

  it('depois de fechar, não responde mais', async () => {
    const host = fakeHost()
    const p = page(['avisos'], { host })
    p.hello()
    p.bridge.dispose()
    p.port().postMessage({ instancia: 'i-1', id: 1, metodo: 'aviso', params: { texto: 'oi' } })
    await tick()
    expect(p.heard).toEqual([])
    expect(host.notice).not.toHaveBeenCalled()
  })
})

describe('quem fala direto com o app, sem passar pela página hospedeira', () => {
  const call = (metodo: string) => JSON.stringify({ tipo: 'pedido', pedido: { instancia: 'i-1', id: 1, metodo, params: { texto: 'oi' } } })

  it('sem a chave certa, o pedido some', async () => {
    const host = fakeHost()
    const onLeft = jest.fn()
    const p = page(['avisos'], { host, onLeft })
    p.hello()
    for (const raw of [call('aviso'), `${'0'.repeat(48)}${call('aviso')}`, `chave:${'0'.repeat(48)}`, '{"tipo":"saiu"}', '']) p.forge(raw)
    p.forge(`${'0'.repeat(48)}${call('aviso')}`)
    await tick()
    expect(host.notice).not.toHaveBeenCalled()
    expect(onLeft).not.toHaveBeenCalled()
    expect(p.heard).toEqual([])
  })

  it('a primeira mensagem não é a chave: a conversa nem começa', () => {
    const run = jest.fn()
    const onLeft = jest.fn()
    const bridge = createBridge({ instance: 'i-1', permissions: [], host: fakeHost(), run, onLeft })
    const key = 'a'.repeat(48)
    bridge.receive('oi')
    bridge.receive(`chave:${key}`)
    bridge.receive(`${key}{"tipo":"saiu"}`)
    expect(onLeft).not.toHaveBeenCalled()
  })

  it('com a chave e um texto torto: não estoura', () => {
    const bridge = createBridge({ instance: 'i-1', permissions: [], host: fakeHost(), run: jest.fn() })
    const key = 'a'.repeat(48)
    bridge.receive(`chave:${key}`)
    for (const text of ['', '{', 'null', '7', '{"tipo":"pedido"}']) expect(() => bridge.receive(key + text)).not.toThrow()
  })
})

describe('pedidos', () => {
  it('sem a permissão, nenhum método chega ao app', async () => {
    const host = fakeHost()
    const p = page([], { host })
    p.hello()
    for (const [metodo, params] of [
      ['contexto', {}],
      ['mensagens.enviar', { texto: 'oi' }],
      ['mensagens.ouvir', {}],
      ['armazenamento.ler', { chave: 'a' }],
      ['armazenamento.gravar', { chave: 'a', valor: 1 }],
      ['armazenamento.apagar', { chave: 'a' }],
      ['aviso', { texto: 'oi' }]
    ] as const) {
      expect([metodo, erro(await p.ask(metodo, params))]).toEqual([metodo, 'sem_permissao'])
    }
    for (const fn of [host.sendMessage, host.read, host.write, host.remove, host.notice]) expect(fn).not.toHaveBeenCalled()
  })

  it('com a permissão, devolve o resultado', async () => {
    const p = page(['contexto', 'mensagens.enviar'])
    p.hello()
    expect((await p.ask('contexto')).resultado).toMatchObject({ pessoa: { id: 'p', nome: 'Ana' } })
    expect((await p.ask('mensagens.enviar', { texto: ' oi ' })).resultado).toEqual({ id: 'm1' })
  })

  it('o que volta do app chega igual, com aspas, tags e quebras de linha', async () => {
    const valor = { texto: '</script>"\'\\\u2028\n${x}' }
    const p = page(['armazenamento'], { host: fakeHost({ read: async () => ({ valor, versao: 1 }) }) })
    p.hello()
    expect((await p.ask('armazenamento.ler', { chave: 'a' })).resultado).toEqual({ valor, versao: 1 })
  })

  it('outra instância ou pedido torto fica sem resposta', async () => {
    const p = page(['contexto'])
    p.hello()
    p.port().postMessage({ instancia: 'outra', id: 99, metodo: 'contexto', params: {} })
    p.port().postMessage('contexto')
    p.port().postMessage({ instancia: 'i-1', id: 'x', metodo: 'contexto' })
    p.port().postMessage({ instancia: 'i-1', id: 10n, metodo: 'contexto' })
    // A porta entrega em ordem: respondido este, os de cima já passaram e ficaram sem resposta.
    const certo = await p.ask('contexto')
    expect(certo.ok).toBe(true)
    expect(p.heard).toEqual([certo])
  })

  it('método desconhecido, até os nomes que todo objeto tem', async () => {
    const p = page(['contexto'])
    p.hello()
    for (const metodo of ['token', 'constructor', '__proto__', 'toString']) expect(erro(await p.ask(metodo))).toBe('metodo_desconhecido')
  })

  it.each([
    ['mensagens.enviar', { texto: '' }],
    ['mensagens.enviar', { texto: 7 }],
    ['mensagens.enviar', { texto: 'a'.repeat(4001) }],
    ['armazenamento.ler', { chave: '../x' }],
    ['armazenamento.ler', {}],
    ['armazenamento.gravar', { chave: 'a', valor: 'é'.repeat(33_000) }],
    ['armazenamento.gravar', { chave: 'a', valor: 'a'.repeat(600_000) }],
    ['armazenamento.gravar', { chave: 'a', valor: undefined }],
    ['armazenamento.gravar', { chave: 'a', valor: 10n }],
    ['aviso', { texto: 'a'.repeat(201) }]
  ])('%s com valor inválido é recusado', async (metodo, params) => {
    const host = fakeHost()
    const p = page(['mensagens.enviar', 'armazenamento', 'avisos'], { host })
    p.hello()
    expect(erro(await p.ask(metodo, params))).toBe('parametro_invalido')
    for (const fn of [host.sendMessage, host.read, host.write, host.notice]) expect(fn).not.toHaveBeenCalled()
  })

  it('limite por método, sem travar os outros', async () => {
    const p = page(['mensagens.enviar', 'contexto'])
    p.hello()
    for (let i = 0; i < 5; i++) expect((await p.ask('mensagens.enviar', { texto: 'oi' })).ok).toBe(true)
    expect(erro(await p.ask('mensagens.enviar', { texto: 'oi' }))).toBe('limite')
    expect((await p.ask('contexto')).ok).toBe(true)
  })

  it('enxurrada: para de responder', async () => {
    const p = page([])
    p.hello()
    for (let i = 0; i < 1000; i++) p.port().postMessage({ instancia: 'i-1', id: i, metodo: 'x' })
    while (p.heard.length < 300) await tick()
    await tick()
    expect(p.heard).toHaveLength(300)
  })

  it('o erro cru do app não chega ao plugin', async () => {
    const read = jest.fn(async () => {
      throw new Error('token abc no servidor 10.0.0.1')
    })
    const p = page(['armazenamento'], { host: fakeHost({ read }) })
    p.hello()
    expect((await p.ask('armazenamento.ler', { chave: 'a' })).erro).toEqual({ codigo: 'falhou', mensagem: 'Não deu para concluir agora.' })
  })
})

describe('eventos', () => {
  it('mensagem do canal só com a permissão de ler', async () => {
    const sem = page(['contexto'])
    const com = page(['mensagens.ler'])
    for (const p of [sem, com]) {
      // Antes do "pronto" não há porta: o evento some, sem estourar.
      p.bridge.emit('tema', theme)
      p.hello()
      p.bridge.emit('mensagem', { texto: 'oi' })
      p.bridge.emit('tema', theme)
    }
    // O 'tema' sai por último: chegou, o que veio antes já chegou.
    while (![sem, com].every((p) => p.heard.at(-1)?.evento === 'tema')) await tick()
    expect(sem.heard.map((h) => h.evento)).toEqual(['tema'])
    expect(com.heard.map((h) => h.evento)).toEqual(['mensagem', 'tema'])
  })
})
