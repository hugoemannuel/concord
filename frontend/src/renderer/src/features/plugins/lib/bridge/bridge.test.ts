import { afterEach, describe, expect, it, vi } from 'vitest'
import { createBridge, type Bridge } from './bridge'
import type { PluginHost } from './methods'
import type { StartMessage } from './protocol'
import type { PluginPermission } from '../permissions'

const theme = { modo: 'escuro' as const, cores: {} }

function fakeHost(over: Partial<PluginHost> = {}): PluginHost {
  return {
    context: () => ({
      servidor: { id: 's', nome: 'S' },
      canal: { id: 'c', nome: 'geral' },
      pessoa: { id: 'p', nome: 'Ana' }
    }),
    sendMessage: vi.fn(async () => ({ id: 'm1' })),
    read: vi.fn(async () => ({ valor: 1, versao: 1 })),
    write: vi.fn(async () => ({ versao: 2 })),
    remove: vi.fn(async () => undefined),
    notice: vi.fn(),
    resize: vi.fn(),
    ...over
  }
}

interface Page {
  hello: (over?: Partial<{ source: unknown; origin: string; data: unknown }>) => void
  start: () => StartMessage | undefined
  starts: () => number
  ask: (metodo: string, params?: unknown) => Promise<Record<string, unknown>>
  heard: Record<string, unknown>[]
  bridge: Bridge
  port: () => MessagePort
}

const open: Bridge[] = []
/** Espera a página ouvir o que falta, o quanto a máquina ocupada demorar (o limite é o do teste). */
const until = (ok: () => boolean): Promise<void> =>
  vi.waitFor(() => expect(ok()).toBe(true), { timeout: 4000, interval: 5 })

/** Uma página de plugin de mentira, do outro lado de um MessageChannel de verdade. */
function page(permissions: PluginPermission[], host = fakeHost(), origin = 'null', onLeft?: () => void): Page {
  const listeners = new Set<(e: unknown) => void>()
  const got: { msg: StartMessage; alvo: string; port: MessagePort }[] = []
  const heard: Record<string, unknown>[] = []
  const waiting = new Map<unknown, (reply: Record<string, unknown>) => void>()
  let closed: Promise<Record<string, unknown>>
  const frame = {
    postMessage: (msg: StartMessage, alvo: string, ports: MessagePort[]) => {
      got.push({ msg, alvo, port: ports[0] })
      ports[0].onmessage = (e) => {
        const reply = e.data as Record<string, unknown>
        heard.push(reply)
        waiting.get(reply.id)?.(reply)
      }
      // Fechada a porta, não chega mais nada: é assim que se sabe, sem esperar, que não há resposta.
      closed = new Promise((r) => ports[0].addEventListener('close', () => r({ semResposta: true })))
    }
  }
  const bridge = createBridge({
    frame: () => frame as unknown as Window,
    origin,
    onLeft,
    permissions,
    theme: () => theme,
    host,
    target: {
      addEventListener: (_: string, fn: never) => listeners.add(fn),
      removeEventListener: (_: string, fn: never) => listeners.delete(fn)
    } as never
  })
  open.push(bridge)
  let id = 0
  return {
    bridge,
    heard,
    port: () => got[0].port,
    start: () => got[0]?.msg,
    starts: () => got.length,
    hello: (over = {}) =>
      listeners.forEach((fn) =>
        fn({ source: frame, origin: 'null', data: { salinha: 1, tipo: 'pronto' }, ...over })
      ),
    ask: (metodo, params) => {
      const mine = ++id
      const reply = new Promise<Record<string, unknown>>((r) => waiting.set(mine, r))
      got[0].port.postMessage({ instancia: got[0].msg.instancia, id: mine, metodo, params })
      return Promise.race([reply, closed])
    }
  }
}

const erro = (r: Record<string, unknown>): unknown => (r.erro as { codigo?: string } | undefined)?.codigo

afterEach(() => open.splice(0).forEach((b) => b.dispose()))

describe('aperto de mão', () => {
  it('só responde à janela do iframe, de origem opaca, com o "pronto" certo', () => {
    const p = page([])
    p.hello({ source: {} })
    p.hello({ source: null })
    p.hello({ origin: 'https://app-salinha.bhrx.com.br' })
    p.hello({ origin: 'https://site.test' })
    p.hello({ data: { salinha: 2, tipo: 'pronto' } })
    p.hello({ data: 'pronto' })
    expect(p.starts()).toBe(0)
    p.hello()
    expect(p.starts()).toBe(1)
    expect(p.start()?.permissoes).toEqual([])
  })

  it('guardado na Salinha: só a moldura do servidor fala, e ela conta quando a página sai', () => {
    const onLeft = vi.fn()
    const p = page([], fakeHost(), 'https://srv.test', onLeft)
    p.hello()
    p.hello({ data: { salinha: 1, tipo: 'saiu' } })
    expect(p.starts()).toBe(0)
    expect(onLeft).not.toHaveBeenCalled()
    p.hello({ origin: 'https://srv.test' })
    expect(p.starts()).toBe(1)
    p.hello({ origin: 'https://srv.test', data: { salinha: 1, tipo: 'saiu' } })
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
    const p = page(['contexto'])
    p.hello()
    p.bridge.dispose()
    expect(await p.ask('contexto')).toEqual({ semResposta: true })
    p.hello()
    expect(p.starts()).toBe(1)
  })
})

describe('pedidos', () => {
  it('sem a permissão, nenhum método chega ao app', async () => {
    const host = fakeHost()
    const p = page([], host)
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
      expect(erro(await p.ask(metodo, params)), metodo).toBe('sem_permissao')
    }
    for (const fn of [host.sendMessage, host.read, host.write, host.remove, host.notice]) {
      expect(fn).not.toHaveBeenCalled()
    }
  })

  it('com a permissão, devolve o resultado', async () => {
    const p = page(['contexto', 'mensagens.enviar'])
    p.hello()
    expect((await p.ask('contexto')).resultado).toMatchObject({ pessoa: { id: 'p', nome: 'Ana' } })
    expect((await p.ask('mensagens.enviar', { texto: ' oi ' })).resultado).toEqual({ id: 'm1' })
  })

  it('outra instância ou pedido torto fica sem resposta', async () => {
    const p = page(['contexto'])
    p.hello()
    p.port().postMessage({ instancia: 'outra', id: 99, metodo: 'contexto', params: {} })
    p.port().postMessage('contexto')
    p.port().postMessage({ instancia: p.start()?.instancia, id: 'x', metodo: 'contexto' })
    // A porta entrega em ordem: respondido este, os de cima já passaram e ficaram sem resposta.
    const certo = await p.ask('contexto')
    expect(certo.ok).toBe(true)
    expect(p.heard).toEqual([certo])
  })

  it('método desconhecido, até os nomes que todo objeto tem', async () => {
    const p = page(['contexto'])
    p.hello()
    for (const metodo of ['token', 'constructor', '__proto__', 'toString']) {
      expect(erro(await p.ask(metodo)), metodo).toBe('metodo_desconhecido')
    }
  })

  it.each([
    ['mensagens.enviar', { texto: '' }],
    ['mensagens.enviar', { texto: 7 }],
    ['mensagens.enviar', { texto: 'a'.repeat(4001) }],
    ['armazenamento.ler', { chave: '../x' }],
    ['armazenamento.ler', {}],
    ['armazenamento.gravar', { chave: 'a', valor: 'é'.repeat(33_000) }],
    ['armazenamento.gravar', { chave: 'a', valor: undefined }],
    ['armazenamento.gravar', { chave: 'a', valor: 10n }],
    ['aviso', { texto: 'a'.repeat(201) }]
  ])('%s com valor inválido é recusado', async (metodo, params) => {
    const host = fakeHost()
    const p = page(['mensagens.enviar', 'armazenamento', 'avisos'], host)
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
    const instancia = p.start()?.instancia
    for (let i = 0; i < 1000; i++) p.port().postMessage({ instancia, id: i, metodo: 'x' })
    await until(() => p.heard.length >= 300)
    // Folga para uma resposta a mais aparecer; máquina lenta aqui não reprova.
    await new Promise((r) => setTimeout(r, 50))
    expect(p.heard).toHaveLength(300)
  })

  it('o erro cru do app não chega ao plugin', async () => {
    const read = vi.fn(async () => {
      throw new Error('token abc no servidor 10.0.0.1')
    })
    const p = page(['armazenamento'], fakeHost({ read }))
    p.hello()
    const r = await p.ask('armazenamento.ler', { chave: 'a' })
    expect(r.erro).toEqual({ codigo: 'falhou', mensagem: 'Não deu para concluir agora.' })
  })
})

describe('eventos', () => {
  it('mensagem do canal só com a permissão de ler', async () => {
    const sem = page(['contexto'])
    const com = page(['mensagens.ler'])
    for (const p of [sem, com]) {
      p.hello()
      p.bridge.emit('mensagem', { texto: 'oi' })
      p.bridge.emit('tema', theme)
    }
    // O 'tema' sai por último: chegou, o que veio antes já chegou.
    await until(() => [sem, com].every((p) => p.heard.at(-1)?.evento === 'tema'))
    expect(sem.heard.map((h) => h.evento)).toEqual(['tema'])
    expect(com.heard.map((h) => h.evento)).toEqual(['mensagem', 'tema'])
  })
})
