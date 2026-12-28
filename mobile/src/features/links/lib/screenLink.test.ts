import { screenPath } from './screenLink'

const A = '11111111-2222-4333-8444-555555555555'
const B = 'aaaaaaaa-2222-4333-8444-555555555555'
const C = 'bbbbbbbb-2222-4333-8444-555555555555'

const path = (route: string) => screenPath(new URL(route, 'https://app-salinha.bhrx.com.br'))

describe('endereço do app web → tela do celular', () => {
  it.each([
    [`/servers/${A}`, `/servidor/${A}`],
    [`/servers/${A.toUpperCase()}/`, `/servidor/${A}`],
    [`/servers/${A}/channels/${B}`, `/servidor/${A}?canal=${B}`],
    [`/servers/${A}/channels/${B}/topicos/${C}?tela=cheia`, `/servidor/${A}?canal=${B}&topico=${C}`],
    [`/dm/c/${A}`, `/dm/${A}`],
    [`/dm/${A}`, `/perfil/${A}`],
    [`/salinhas/${A}`, `/salinhas/${A}`],
    [`/melhorias/salinhas-em-jogo/${A}`, `/salinhas/${A}`],
    [`/plugins/${A}`, `/plugins/${A}`],
    ['/proposals', '/propostas'],
    [`/proposals?proposal=${A}`, `/propostas/${A}`],
    ['/proposals?proposal=../chamada', '/propostas'],
    ['/friends', '/amigos'],
    ['/changelog', '/novidades'],
    ['/ranking', '/ranking'],
    ['/ranking?aba=servidores', '/ranking?aba=servidores'],
    ['/favoritas/lembretes', '/agenda']
  ])('%s → %s', (route, screen) => expect(path(route)).toBe(screen))

  it.each(['/', '/servers/1', `/servers/${A}/outra`, '/login', '/chamada', '/configuracoes', `/api/servers/${A}`])('%s não é tela daqui', (route) =>
    expect(path(route)).toBeNull()
  )
})
