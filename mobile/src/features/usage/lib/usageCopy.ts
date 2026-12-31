// Cópia do desktop (frontend/src/renderer/src/features/usage/lib/usageCopy.ts): mantenha os dois iguais.
import type { UsageStatus, UsageTrend } from '../api/usageReport'

// Todos os textos da aba Uso do painel (docs/adr/0137), num lugar só para revisar.

/** O nome de cada função (chaves de backend/internal/usageobs/catalog.go). */
export const FEATURE_LABELS: Record<string, string> = {
  mensagem_canal: 'Mensagem em canal',
  mensagem_direta: 'Mensagem direta',
  mensagem_grupo: 'Mensagem em grupo',
  mensagem_topico: 'Mensagem em tópico',
  mensagem_forum: 'Mensagem em fórum',
  resposta: 'Responder mensagem',
  reacao: 'Reagir',
  super_reacao: 'Super reação',
  figurinha: 'Figurinha',
  gif: 'GIF',
  arquivo: 'Imagem, vídeo ou arquivo',
  mensagem_de_voz: 'Mensagem de voz',
  visualizacao_unica: 'Visualização única',
  encaminhar: 'Encaminhar',
  ler_em_voz_alta: 'Ler em voz alta (/tts)',
  enquete: 'Criar enquete',
  voto_enquete: 'Votar em enquete',
  mensagem_favorita: 'Favoritar mensagem',
  editar_mensagem: 'Editar mensagem',
  fixar_mensagem: 'Fixar mensagem',
  busca: 'Buscar mensagens',
  agendar_mensagem: 'Agendar mensagem',
  lembrete: 'Lembrete',
  estilo_digitando: 'Estilo do “digitando”',

  chamada_canal: 'Canal de voz',
  chamada_direta: 'Chamada direta',
  chamada_grupo: 'Chamada em grupo',
  transmitir_live: 'Transmitir live',
  assistir_live: 'Assistir live',
  palpite_aposta: 'Palpite',
  mesa_de_sons: 'Mesa de sons',
  atividade: 'Atividade ou jogo na chamada',
  desenho_na_live: 'Desenhar na live',
  musica: 'Música com o Maestro',
  castigo: 'Castigo',
  convite_visitante: 'Convite de visitante',
  camera: 'Câmera',
  fundo_da_camera: 'Fundo ou desfoque da câmera',
  reducao_de_ruido: 'Redução de ruído',
  apertar_para_falar: 'Apertar para falar',
  overlay: 'Overlay no jogo',
  live_flutuante: 'Live em janela flutuante',

  pedir_amizade: 'Pedir amizade',
  criar_servidor: 'Criar servidor',
  entrar_servidor: 'Entrar em servidor',
  link_de_convite: 'Criar link de convite',
  cargos: 'Mexer em cargos',
  emoji_e_figurinha_nova: 'Enviar emoji ou figurinha nova',
  boas_vindas: 'Configurar boas-vindas',
  criar_evento: 'Criar evento',
  responder_evento: 'Responder a evento',
  salinhas_em_jogo: 'Salinhas em Jogo',
  estatisticas_servidor: 'Estatísticas do servidor',
  ranking_servidores: 'Ranking de servidores',
  silenciar_avisos: 'Silenciar avisos',
  anotacao_pessoal: 'Anotação pessoal',
  apelido_de_amigo: 'Apelido de amigo',
  ver_perfil: 'Ver perfil de alguém',
  troca_rapida: 'Troca rápida (Ctrl+K)',

  editar_perfil: 'Editar perfil',
  perfil_do_servidor: 'Perfil do servidor',
  enfeite_de_avatar: 'Enfeite de avatar',
  plaquinha: 'Plaquinha',
  perfis_salvos: 'Perfis salvos',
  copiar_perfil: 'Copiar perfil',
  etiqueta_do_servidor: 'Etiqueta do servidor',
  sons_do_app: 'Sons do app',
  som_de_entrada: 'Som de entrada e saída',
  musica_na_nota: 'Música na nota',
  tema: 'Tema diferente do padrão',
  tema_proprio: 'Tema próprio',
  icone_do_app: 'Ícone do app',

  comando_de_bot: 'Comando ou botão de bot',
  instalar_bot: 'Instalar bot',
  criar_bot: 'Criar bot',
  webhook: 'Criar webhook',
  chave_de_api: 'Criar chave de API',
  abrir_plugin: 'Abrir plugin',
  instalar_plugin: 'Instalar plugin',
  criar_plugin: 'Criar plugin',
  mostrar_jogo: 'Mostrar o jogo aberto',
  mostrar_musica: 'Mostrar a música',
  retrospectiva: 'Retrospectiva',
  proposta: 'Enviar proposta',
  voto_proposta: 'Votar em proposta',

  volume_por_pessoa: 'Volume por pessoa',
  atalhos_de_teclado: 'Atalhos de teclado',
  corretor_ortografico: 'Corretor ortográfico',
  abrir_notificacao: 'Abrir pela notificação',
  previa_de_link: 'Abrir prévia de link'
}

export const STATUS_COPY: Record<UsageStatus, { title: string; hint: string }> = {
  muito: { title: 'Muito usadas', hint: '40% ou mais das pessoas ativas usaram.' },
  medio: { title: 'Usadas por uma parte', hint: 'De 15% a 40% das pessoas ativas usaram.' },
  pouco: { title: 'Pouco usadas', hint: 'De 5% a 15% das pessoas ativas usaram.' },
  quase_nada: { title: 'Quase nunca usadas', hint: 'Menos de 5% das pessoas ativas usaram.' },
  ninguem: { title: 'Ninguém usou', hint: 'Aparecem para todo mundo, são contadas, e ninguém usou no período.' },
  nova: { title: 'Novas', hint: 'Saíram há menos de 30 dias. Ainda é cedo para dizer se pegaram.' },
  restrita: {
    title: 'Só aparecem para alguns',
    hint: 'Dependem de cargo, sistema ou época do ano. Número baixo aqui não quer dizer que não gostaram.'
  },
  contando: { title: 'Começamos a contar agora', hint: 'A contagem ainda não cobre o período inteiro.' },
  nao_medida: { title: 'Ainda não medimos', hint: 'Existem no app, mas ninguém conta.' }
}

export const TREND_COPY: Record<UsageTrend, string> = { sobe: 'Subindo', desce: 'Caindo', igual: 'Estável' }

export const PLATFORM_LABELS: Record<string, string> = {
  windows: 'Windows',
  linux: 'Linux',
  web: 'Navegador',
  android: 'Android'
}

export const COPY = {
  loading: 'Carregando o uso',
  forbidden: 'Só para devs.',
  error: 'Não foi possível carregar o uso.',
  retry: 'Tentar de novo',
  intro: (through: string) => `Só totais, até ${through}. Ninguém aparece pelo nome.`,
  few: (floor: number) => `menos de ${floor}`,

  activeTitle: 'Pessoas ativas',
  activeDay: 'No último dia',
  activeWeek: 'Em 7 dias',
  activeMonth: 'Em 30 dias',
  signups: (days: number) => `Contas novas em ${days} dias`,
  before: (value: string) => `Antes: ${value}`,
  chartTitle: 'Ao longo do tempo',
  chartDay: 'Por dia',
  chartWeek: 'Em 7 dias',
  chartEmpty: 'O gráfico aparece a partir do segundo dia.',

  featuresTitle: 'Funções',
  people: (n: string) => `${n} pessoas`,
  lessThanOne: 'menos de 1%',
  times: (n: string) => `${n} vezes`,
  returned: (pct: number) => `${pct}% usaram de novo em outra semana`,
  since: (day: string) => `contada desde ${day}`,
  restrictedTag: 'Só para alguns',

  returnsTitle: 'Quem criou conta e voltou',
  returnsHint: 'Por semana de cadastro. O traço quer dizer que o prazo ainda não passou ou que a semana teve menos de 5 contas novas.',
  returnsHead: ['Semana de', 'Contas novas', 'No dia seguinte', 'Uma semana depois', 'Um mês depois'],
  returnsEmpty: 'Nenhuma semana fechada ainda.',

  platformsTitle: 'Onde usam',
  versionsTitle: 'Versão do app',
  otherVersions: 'Outras versões',
  slicesEmpty: 'Sem dados no período.',
  slicesSince: (day: string) => `Contado desde ${day}. Quem usa um app mais antigo não aparece aqui.`,

  howTitle: 'Como a conta é feita',
  how: [
    'Pessoa ativa é quem fez alguma coisa na Salinha no dia (mandou mensagem, reagiu, entrou em chamada) ou mexeu no app por pelo menos um minuto. App aberto na bandeja, minimizado ou parado não conta.',
    'Bots, visitantes e contas excluídas ficam de fora.',
    'Cada função mostra que parte das pessoas ativas usou. As que só o app sabe contar se comparam com quem já tem um app que conta.',
    'Em quem voltou, uma semana depois é do 7º ao 13º dia após criar a conta, e um mês depois, do 30º ao 36º.',
    'Quando menos de 5 pessoas usaram alguma coisa, o número não aparece.'
  ]
}
