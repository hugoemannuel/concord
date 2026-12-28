import { incomingLink, isHomeLink } from './incomingLink'

const SERVER = 'https://api.exemplo.com/api'
const WEB = 'https://app-salinha.bhrx.com.br'
const BOT = '11111111-2222-4333-8444-555555555555'
const GUEST = 'aZ0_-'.repeat(9).slice(0, 43)

const open = (raw: string) => incomingLink(raw, SERVER)

describe('links que abrem o app', () => {
  it.each([
    ['convite', '/convite/turma-da-bia', '/convite/TURMADABIA'],
    ['adicionar bot', `/bots/${BOT}/adicionar`, `/bots/${BOT}/adicionar`],
    ['aviso', '/aviso/abc-1', '/aviso/abc-1'],
    ['servidor', `/servers/${BOT}`, `/servidor/${BOT}`],
    ['programa pedindo acesso', '/autorizar?client_id=abc&lixo=1', '/autorizar?pedido=~3Fclient_id~3Dabc']
  ])('%s: precisa da conta e vale nos dois endereços', (_name, link, path) => {
    expect(open(WEB + link)).toEqual({ path, needsAccount: true })
    expect(open(`salinha:/${link}`)).toEqual({ path, needsAccount: true })
  })

  it.each([
    ['confirmar e-mail', '/verify-email?token=a1-B_2', '/confirmar-email?token=a1-B_2'],
    ['redefinir senha', '/reset-password?token=a1', '/redefinir-senha?token=a1'],
    ['link sem o código', '/verify-email', '/confirmar-email'],
    ['código com outra coisa dentro', '/reset-password?token=a%26b%3D1', '/redefinir-senha'],
    ['visitante', `/visitante/${GUEST}`, `/visitante/${GUEST}`]
  ])('%s: abre para qualquer um', (_name, link, path) => {
    expect(open(WEB + link)).toEqual({ path, needsAccount: false })
    expect(open(`salinha:/${link}`)).toEqual({ path, needsAccount: false })
  })

  it('o endereço sem tela nenhuma é a inicial, só se for nosso', () => {
    expect(isHomeLink(WEB, SERVER)).toBe(true)
    expect(isHomeLink(`${WEB}/ranking`, SERVER)).toBe(false)
    expect(isHomeLink('https://exemplo.com/', SERVER)).toBe(false)
    expect(isHomeLink('salinha://', SERVER)).toBe(false)
  })

  it('o servidor do build também é nosso', () => {
    expect(open('https://api.exemplo.com/convite/K7P2QX9M')?.path).toBe('/convite/K7P2QX9M')
  })

  it.each([
    'https://mau.com/convite/K7P2QX9M',
    'https://app-salinha.bhrx.com.br@mau.com/convite/K7P2QX9M',
    'https://eu@app-salinha.bhrx.com.br/convite/K7P2QX9M',
    'http://app-salinha.bhrx.com.br/convite/K7P2QX9M',
    `${WEB}/servers/1`,
    `${WEB}/`,
    'salinha://',
    'salinha:///',
    'salinha://configuracoes/account',
    'salinha://chamada',
    'salinha://autorizar',
    'salinha://autorizar/outra?client_id=abc',
    'salinha://convite/../configuracoes',
    `salinha://autorizar?client_id=${'a'.repeat(9000)}`,
    'javascript:alert(1)',
    'nada'
  ])('ignora %s', (raw) => {
    expect(open(raw)).toBeNull()
  })
})
