// Seções da tela de Configurações no celular: lista de seções que abre uma seção por vez, como no Discord
// mobile e na versão web em tela pequena. Porte do settingsNav do desktop, só com o que vale no celular
// (atalhos e vídeo/fundo de câmera ficam no desktop; "Aplicativo" aqui é a versão e a atualização do APK).

export type SettingsSectionId = 'account' | 'creditos' | 'games' | 'profiles' | 'activity' | 'privacy' | 'ia' | 'plugins' | 'bots' | 'appearance' | 'voice' | 'notifications' | 'app'

export interface SettingsSection {
  id: SettingsSectionId
  label: string
  group: 'user' | 'app'
  /** Palavras que a busca também encontra (o que tem dentro da seção). */
  keywords: string[]
}

export const SETTINGS_GROUPS: { id: SettingsSection['group']; label: string }[] = [
  { id: 'user', label: 'Configurações de usuário' },
  { id: 'app', label: 'Configurações do aplicativo' }
]

export const SETTINGS_SECTIONS: SettingsSection[] = [
  { id: 'account', label: 'Minha conta', group: 'user', keywords: ['conta', 'usuário', 'e-mail', 'email', 'nome de usuário', 'senha', 'aniversário', 'membro desde', 'excluir conta', 'sair de todos os dispositivos'] },
  { id: 'creditos', label: 'Pontos', group: 'user', keywords: ['pontos', 'comprar', 'créditos', 'saldo', 'recarga', 'pix', 'cartão', 'cripto', 'extrato'] },
  { id: 'games', label: 'Contas de jogo', group: 'user', keywords: ['riot', 'riot id', 'league of legends', 'lol', 'palpites', 'região', 'dota', 'steam', 'cs2', 'counter-strike', 'faceit'] },
  {
    id: 'profiles',
    label: 'Perfis',
    group: 'user',
    // prettier-ignore
    keywords: [
      'perfil', 'avatar', 'foto', 'gif', 'banner', 'cor', 'bio', 'sobre mim', 'pronomes', 'nota', 'links', 'steam', 'twitch', 'aniversário',
      'som de entrada', 'entrada na call', 'som de saída', 'saída da call', 'som da live', 'abrir live', 'personalizar', 'efeito', 'borda',
      'fundo do perfil', 'textura', 'estilo do nome', 'status', 'invisível', 'invisivel', 'presença', 'online', 'ausente', 'não perturbe',
      'tag do servidor', 'digitando', 'frase', 'animação'
    ]
  },
  { id: 'activity', label: 'Atividade', group: 'user', keywords: ['atividade', 'jogo', 'jogando', 'app', 'usando', 'música', 'ouvindo', 'spotify', 'steam', 'esconder', 'pausar', 'em atividade', 'acesso ao uso', 'acesso a notificações'] },
  { id: 'privacy', label: 'Privacidade e segurança', group: 'user', keywords: ['privacidade', 'segurança', 'bloquear', 'bloqueados', 'pedido de amizade', 'amigos', 'mensagem direta', 'dm', '18+', 'idade', 'maiores de 18'] },
  { id: 'ia', label: 'IA (MCP)', group: 'user', keywords: ['conectar ia', 'inteligência artificial', 'claude', 'chatgpt', 'cursor'] },
  { id: 'plugins', label: 'Plugins', group: 'user', keywords: ['criar plugin', 'meus plugins', 'vitrine', 'inteligência artificial', 'claude', 'chatgpt', 'html', 'enquete rápida', 'cronômetro', 'sorteio'] },
  { id: 'bots', label: 'Bots e API', group: 'user', keywords: ['bot', 'bots', 'api', 'token', 'comando', 'automação', 'sdk', 'desenvolvedor', 'programar', 'ia', 'vitrine'] },
  { id: 'appearance', label: 'Aparência', group: 'app', keywords: ['tema', 'cores', 'escuro', 'claro', 'modo escuro', 'amoled', 'contraste', 'sistema', 'ícone', 'ícone do app'] },
  { id: 'voice', label: 'Voz e áudio', group: 'app', keywords: ['voz', 'microfone', 'saída', 'fone', 'ruído', 'teste do microfone', 'modo de entrada', 'detecção de voz', 'apertar para falar', 'push to talk', 'ptt'] },
  { id: 'notifications', label: 'Notificações', group: 'app', keywords: ['notificação', 'som', 'sons', 'pacote de sons', 'volume dos sons', 'áudio próprio', 'toque', 'silenciado', 'não perturbe'] },
  { id: 'app', label: 'Aplicativo', group: 'app', keywords: ['atualização', 'procurar atualização', 'update', 'versão'] }
]

export function findSection(id: string | undefined): SettingsSection | undefined {
  return SETTINGS_SECTIONS.find((s) => s.id === id)
}

/** "Notificação" acha "notificacao" e vice-versa. */
const normalize = (text: string): string =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()

/** As seções que a busca deixa aparecer: pelo nome ou pelo que tem dentro. */
export function filterSections(query: string, sections: SettingsSection[] = SETTINGS_SECTIONS): SettingsSection[] {
  const q = normalize(query)
  if (!q) return sections
  return sections.filter((s) => [s.label, ...s.keywords].some((text) => normalize(text).includes(q)))
}

/** Seções de cada grupo, na ordem (sem as escondidas); grupo sem seção não aparece. */
export function groupedSections(hidden: ReadonlySet<SettingsSectionId> = new Set(), query = ''): { id: string; label: string; sections: SettingsSection[] }[] {
  const visible = filterSections(query).filter((s) => !hidden.has(s.id))
  return SETTINGS_GROUPS.map((g) => ({ ...g, sections: visible.filter((s) => s.group === g.id) })).filter((g) => g.sections.length > 0)
}
