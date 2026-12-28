import { describe, expect, it } from 'vitest'
import { appPathFromClick, appPathFromUrl, linkClickOf, serverIdOfPath } from './appRouteLink'

const WEB = 'https://app-salinha.bhrx.com.br'
const MINE = 'https://meu.test'
const A = '11111111-2222-4333-8444-555555555555'
const B = 'aaaaaaaa-2222-4333-8444-555555555555'
const C = 'bbbbbbbb-2222-4333-8444-555555555555'

const path = (url: string): string | null => appPathFromUrl(url, [MINE, undefined, 'lixo'])

describe('link do app web tocado dentro do app', () => {
  // Regressão: servidor, canal e tópico mandados na conversa abriam o navegador.
  it.each([
    `/servers/${A}`,
    `/servers/${A}/channels/${B}`,
    `/servers/${A}/channels/${B}/topicos/${C}?tela=cheia`,
    `/dm/${A}`,
    `/dm/c/${A}`,
    `/plugins/${A}`,
    `/salinhas/${A}`,
    `/aviso/${A}`,
    `/melhorias/salinhas-em-jogo/${A}`,
    `/proposals?proposal=${A}`,
    '/favoritas/lembretes',
    '/ranking',
    '/friends',
    '/'
  ])('%s abre aqui', (route) => {
    expect(path(WEB + route)).toBe(route)
    expect(path(MINE + route)).toBe(route)
  })

  it.each([
    `https://mau.com/servers/${A}`,
    `https://app-salinha.bhrx.com.br@mau.com/servers/${A}`,
    `https://eu@app-salinha.bhrx.com.br/servers/${A}`,
    `http://app-salinha.bhrx.com.br/servers/${A}`,
    `${WEB}/servers/1`,
    `${WEB}/servers/${A}/channels/../../../login`,
    `${WEB}/login`,
    `${WEB}/api/servers/${A}`,
    `${WEB}/convite/turma-da-bia`,
    'javascript:alert(1)',
    'nada'
  ])('%s segue o caminho de sempre', (url) => {
    expect(path(url)).toBeNull()
  })

  it('só o clique simples: com Ctrl, Shift ou o botão do meio a pessoa quer outra janela', () => {
    const plain = { href: `${WEB}/servers/${A}`, button: 0, ctrlKey: false, metaKey: false, shiftKey: false, defaultPrevented: false }
    expect(appPathFromClick(plain, [])).toBe(`/servers/${A}`)
    for (const other of [{ button: 1 }, { ctrlKey: true }, { metaKey: true }, { shiftKey: true }, { defaultPrevented: true }, { href: null }]) {
      expect(appPathFromClick({ ...plain, ...other }, [])).toBeNull()
    }
  })

  it('lê o clique dentro ou fora de um link', () => {
    const event = (target: unknown): MouseEvent => ({ target, button: 0 }) as unknown as MouseEvent
    expect(linkClickOf(event({ closest: () => ({ href: 'https://x.test/' }) })).href).toBe('https://x.test/')
    expect(linkClickOf(event({ closest: () => null })).href).toBeNull()
    expect(linkClickOf(event(null)).href).toBeNull()
  })

  it('diz o servidor do caminho', () => {
    expect(serverIdOfPath(`/servers/${A.toUpperCase()}/channels/${B}`)).toBe(A)
    expect(serverIdOfPath('/ranking')).toBeNull()
  })
})
