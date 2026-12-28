// Seções da tela de Configurações (navegação da esquerda, como no Discord) e a
// busca do topo.

export type SettingsSectionId =
  | 'account'
  | 'creditos'
  | 'jogos'
  | 'profiles'
  | 'activity'
  | 'privacy'
  | 'ia'
  | 'plugins'
  | 'bots'
  | 'appearance'
  | 'voice'
  | 'video'
  | 'keybinds'
  | 'notifications'
  | 'app'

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
  {
    id: 'account',
    label: 'Minha conta',
    group: 'user',
    keywords: ['conta', 'usuário', 'e-mail', 'email', 'nome de usuário', 'membro desde']
  },
  {
    id: 'creditos',
    label: 'Pontos',
    group: 'user',
    keywords: [
      'pontos',
      'comprar',
      'créditos',
      'saldo',
      'recarga',
      'pix',
      'cartão',
      'cripto',
      'extrato'
    ]
  },
  {
    id: 'jogos',
    label: 'Contas de jogo',
    group: 'user',
    keywords: ['riot', 'riot id', 'league of legends', 'lol', 'palpites', 'região', 'dota', 'steam', 'cs2', 'counter-strike', 'faceit']
  },
  {
    id: 'profiles',
    label: 'Perfis',
    group: 'user',
    keywords: [
      'perfil',
      'avatar',
      'foto',
      'gif',
      'banner',
      'cor',
      'bio',
      'sobre mim',
      'pronomes',
      'nota',
      'links',
      'steam',
      'twitch',
      'aniversário',
      'som de entrada',
      'entrada na call',
      'som de saída',
      'saída da call',
      'som da live',
      'abrir live',
      'personalizar',
      'efeito',
      'borda',
      'fundo do perfil',
      'textura',
      'estilo do nome',
      'status',
      'invisível',
      'invisivel',
      'presença',
      'online',
      'ausente',
      'não perturbe',
      'tag do servidor',
      'digitando',
      'frase',
      'animação'
    ]
  },
  {
    id: 'activity',
    label: 'Atividade',
    group: 'user',
    keywords: [
      'atividade',
      'jogo',
      'jogando',
      'app',
      'usando',
      'música',
      'ouvindo',
      'spotify',
      'steam',
      'esconder',
      'pausar',
      'em atividade'
    ]
  },
  {
    id: 'privacy',
    label: 'Privacidade e segurança',
    group: 'user',
    keywords: [
      'privacidade',
      'segurança',
      'bloquear',
      'bloqueados',
      'pedido de amizade',
      'amigos',
      'mensagem direta',
      'dm',
      '18+',
      'idade',
      'maiores de 18'
    ]
  },
  {
    id: 'ia',
    label: 'IA (MCP)',
    group: 'user',
    keywords: ['conectar ia', 'inteligência artificial', 'claude', 'chatgpt', 'cursor']
  },
  {
    id: 'plugins',
    label: 'Plugins',
    group: 'user',
    keywords: ['criar plugin', 'meus plugins', 'vitrine', 'inteligência artificial', 'claude', 'chatgpt', 'html', 'enquete rápida', 'cronômetro', 'sorteio']
  },
  {
    id: 'bots',
    label: 'Bots e API',
    group: 'user',
    keywords: ['bot', 'bots', 'api', 'token', 'comando', 'automação', 'sdk', 'desenvolvedor', 'programar', 'ia', 'vitrine']
  },
  {
    id: 'appearance',
    label: 'Aparência',
    group: 'app',
    keywords: ['tema', 'cores', 'escuro', 'claro', 'modo escuro', 'amoled', 'contraste', 'sistema', 'ícone', 'ícone do app', 'favicon']
  },
  {
    id: 'voice',
    label: 'Voz e áudio',
    group: 'app',
    keywords: [
      'voz',
      'microfone',
      'saída',
      'fone',
      'ruído',
      'rnnoise',
      'teste do microfone',
      'modo de entrada',
      'detecção de voz',
      'apertar para falar',
      'push to talk',
      'ptt'
    ]
  },
  {
    id: 'video',
    label: 'Vídeo',
    group: 'app',
    keywords: [
      'vídeo',
      'câmera',
      'camera',
      'webcam',
      'fundo',
      'plano de fundo',
      'desfoque',
      'borrar',
      'prévia',
      'imagem'
    ]
  },
  {
    id: 'keybinds',
    label: 'Atalhos',
    group: 'app',
    keywords: [
      'atalhos',
      'teclas',
      'teclado',
      'mouse',
      'botão',
      'mutar',
      'ensurdecer',
      'segundo plano',
      'global'
    ]
  },
  {
    id: 'notifications',
    label: 'Notificações',
    group: 'app',
    keywords: [
      'notificação',
      'som',
      'sons',
      'pacote de sons',
      'volume dos sons',
      'áudio próprio',
      'toque',
      'barra de tarefas',
      'área de trabalho',
      'não perturbe'
    ]
  },
  {
    id: 'app',
    label: 'Aplicativo',
    group: 'app',
    keywords: [
      'windows',
      'iniciar',
      'inicialização',
      'atualização',
      'atualização automática',
      'update',
      'overlay',
      'jogos',
      'opacidade'
    ]
  }
]

/** "Notificação" acha "notificacao" e vice-versa. */
const normalize = (text: string): string =>
  text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()

export function filterSections(
  query: string,
  sections: SettingsSection[] = SETTINGS_SECTIONS
): SettingsSection[] {
  const q = normalize(query)
  if (!q) return sections
  return sections.filter((s) =>
    [s.label, ...s.keywords].some((text) => normalize(text).includes(q))
  )
}

/** Seções que só aparecem às vezes (Pontos, Contas de jogo): false = some. */
export function optionalSections(
  sections: SettingsSection[],
  shown: Partial<Record<SettingsSectionId, boolean>>
): SettingsSection[] {
  return sections.filter((s) => shown[s.id] !== false)
}

/** Nome mostrado na conta: o de exibição, ou o @ se não houver. */
export function accountName(
  user: { display_name?: string; username?: string } | null | undefined
): string {
  return user?.display_name || user?.username || ''
}

/** A seção pedida; se ela não existe (some em algumas versões), a primeira. */
export function currentSettingsSection(
  sections: SettingsSection[],
  id: SettingsSectionId
): SettingsSection {
  return sections.find((s) => s.id === id) ?? sections[0]
}

/**
 * Largura da coluna do conteúdo: Perfis, Plugins e Bots têm editor + prévia lado a
 * lado e precisam de mais espaço (Bots, sem encostar no botão de fechar); o resto
 * fica na coluna estreita de leitura.
 */
export function settingsContentWidth(id: SettingsSectionId): string {
  if (id === 'profiles' || id === 'plugins') return 'max-w-[1080px]'
  return id === 'bots' ? 'max-w-[900px]' : 'max-w-[740px]'
}

/**
 * O Esc fecha as configurações, menos quando já foi tratado (o recorte de
 * imagem para o evento) ou quando há um modal aberto por cima: o listener das
 * configurações roda antes do do modal, então o Esc é só do modal.
 */
export function escClosesSettings(
  e: { key: string; defaultPrevented: boolean },
  modalOpen: boolean
): boolean {
  return e.key === 'Escape' && !e.defaultPrevented && !modalOpen
}
