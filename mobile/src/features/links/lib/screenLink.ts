// O endereço de uma tela do app web (o que a pessoa copia do navegador) → a mesma tela no celular. Puro.

const ID = '([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})'

const PROPOSAL = new RegExp(`^${ID}$`, 'i')

type Build = (ids: string[], query: URLSearchParams) => string

const only = (path: string): Build => () => path

function serverPath([serverId, channelId, topicId]: string[]): string {
  const query = [channelId && `canal=${channelId}`, topicId && `topico=${topicId}`].filter(Boolean).join('&')
  return `/servidor/${serverId}${query ? `?${query}` : ''}`
}

const SCREENS: [path: string, build: Build][] = [
  [`servers/${ID}(?:/channels/${ID}(?:/topicos/${ID})?)?`, serverPath],
  [`dm/c/${ID}`, ([id]) => `/dm/${id}`],
  [`dm/${ID}`, ([id]) => `/perfil/${id}`],
  [`(?:melhorias/salinhas-em-jogo|salinhas)/${ID}`, ([id]) => `/salinhas/${id}`],
  [`plugins/${ID}`, ([id]) => `/plugins/${id}`],
  ['proposals', (_, query) => (PROPOSAL.test(query.get('proposal') ?? '') ? `/propostas/${query.get('proposal')}` : '/propostas')],
  ['friends', only('/amigos')],
  ['ranking', (_, query) => (query.get('aba') === 'servidores' ? '/ranking?aba=servidores' : '/ranking')],
  ['changelog', only('/novidades')],
  ['melhorias', only('/melhorias')],
  ['melhorias/servidores-de-jogos', only('/servidores-de-jogos')],
  ['melhorias/salinhas-em-jogo', only('/salinhas-em-jogo')],
  ['favoritas', only('/agenda?aba=favoritas')],
  ['favoritas/lembretes', only('/agenda')],
  ['favoritas/agendadas', only('/agenda?aba=agendadas')]
]

const ROUTES = SCREENS.map(([path, build]) => ({ match: new RegExp(`^/${path}/?$`, 'i'), build }))

/** Só as telas daqui; `url` já conferido como nosso (ver incomingLink). */
export function screenPath(url: URL): string | null {
  for (const { match, build } of ROUTES) {
    const found = match.exec(url.pathname)
    if (found) return build(found.slice(1).map((id) => id?.toLowerCase()), url.searchParams)
  }
  return null
}
