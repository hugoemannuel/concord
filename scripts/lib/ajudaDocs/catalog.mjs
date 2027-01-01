// Catálogo da Central de Ajuda (/ajuda): categorias, artigos e destaques.
export const SITE = 'https://salinha.bhrx.com.br'

export const CATEGORIES = [
  {
    id: 'basico',
    title: 'O básico do Salinha',
    description: 'Primeiros passos, chat, voz, vídeo, amigos e convites.',
    articles: [
      { slug: 'primeiros-passos', title: 'Primeiros passos' },
      { slug: 'chat-e-mensagens', title: 'Chat e mensagens' },
      { slug: 'voz-video-e-tela', title: 'Voz, vídeo e transmissão de tela' },
      { slug: 'amigos-e-dms', title: 'Amigos e mensagens diretas' },
      { slug: 'convites', title: 'Convites' },
      { slug: 'gestos-no-android', title: 'Gestos no app Android' }
    ]
  },
  {
    id: 'conta',
    title: 'Configurações de conta',
    description: 'Conta, perfis, aparência, áudio, notificações, pontos e app desktop.',
    articles: [
      { slug: 'minha-conta-e-seguranca', title: 'Minha conta e segurança' },
      { slug: 'perfis', title: 'Perfis' },
      { slug: 'aparencia-e-temas', title: 'Aparência e temas' },
      { slug: 'voz-video-e-atalhos', title: 'Voz, vídeo e atalhos' },
      { slug: 'notificacoes-e-privacidade', title: 'Notificações e privacidade' },
      { slug: 'pontos-e-presentes', title: 'Pontos, recarga e presentes' },
      { slug: 'ia-bots-e-plugins', title: 'IA, bots e plugins' },
      { slug: 'aplicativo-desktop', title: 'Aplicativo no desktop' }
    ]
  },
  {
    id: 'servidores',
    title: 'Configurações de servidores',
    description: 'Personalização, canais, cargos, moderação, eventos e bots.',
    articles: [
      { slug: 'visao-geral-e-expressoes', title: 'Visão geral, aparência e expressões' },
      { slug: 'canais-e-categorias', title: 'Canais e categorias' },
      { slug: 'cargos-e-permissoes', title: 'Cargos e permissões' },
      { slug: 'membros-convites-e-moderacao', title: 'Membros, convites e moderação' },
      { slug: 'eventos-do-servidor', title: 'Eventos do servidor' },
      { slug: 'eventos-bots-e-plugins', title: 'Eventos, bots, webhooks e plugins' }
    ]
  },
  {
    id: 'diversao',
    title: 'Jogos, níveis e diversão',
    description: 'XP, conquistas, rank, música, palpites e partidas entre servidores.',
    articles: [
      { slug: 'niveis-xp-e-conquistas', title: 'Níveis, XP e conquistas' },
      { slug: 'rank-global', title: 'Rank global' },
      { slug: 'musica-na-call', title: 'Música na call com o Maestro' },
      { slug: 'salinhas-em-jogo', title: 'Salinhas em Jogo' },
      { slug: 'palpites-nas-lives', title: 'Palpites nas lives' }
    ]
  }
]

export const FEATURED = [
  'basico/primeiros-passos',
  'basico/voz-video-e-tela',
  'conta/perfis',
  'servidores/cargos-e-permissoes',
  'servidores/canais-e-categorias'
]

export const categoryUrl = (catId) => `/ajuda/${catId}/`
export const articleUrl = (catId, slug) => `/ajuda/${catId}/${slug}/`
export const articleKey = (catId, slug) => `${catId}/${slug}`
