import type { BackTarget } from './goBack'

/** Telas (o nome da rota) em que arrastar para a direita não é com o `ScreenShell`. */
export const NO_SWIPE_BACK: ReadonlySet<string> = new Set([
  // O início não tem para onde voltar.
  'index',
  // O histórico já volta sozinho; no campo de mensagem, arrastar para o lado cancela o áudio.
  'canal/[channelId]',
  'dm/[conversationId]',
  'topico/[topicId]',
  // A chamada tem os gestos dela (CallSwipe), e a tela cheia, os do zoom.
  'chamada',
  'chamada-recebida',
  'tela-cheia',
  'visitas/[serverId]',
  'visitante/[token]',
  // A página do plugin é de fora: o dedo ali é dela.
  'plugins/aberto',
  // Pede uma resposta: sair sem querer não pode parecer uma.
  'autorizar',
  // Entrada e links do e-mail: o que já foi digitado se perderia.
  'cadastro',
  'recuperar-senha',
  'redefinir-senha',
  'confirmar-email'
])

/** Arrastar a tela para a direita, de qualquer ponto, volta? */
export const swipesBack = (route: string): boolean => !NO_SWIPE_BACK.has(route)

/** Para onde o voltar vai sem tela atrás (abriu por link): o mesmo lugar da seta de cada tela. */
export function backTargetOf(route: string): BackTarget {
  if (route.startsWith('propostas/') && route !== 'propostas/index') return '/propostas'
  if (route === 'bots/[botId]/index' || route === 'bots/[botId]/regras') return '/configuracoes/bots'
  return '/'
}
