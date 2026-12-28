// Cópia do desktop (frontend/src/renderer/src/features/apm/lib/apmNames.ts): mantenha os dois iguais.
// Nomes que a pessoa lê no lugar dos nomes do código. Puro.

const SCREENS: Record<string, string> = {
  AppShell: 'Página aberta (conversa, amigos e outras)',
  Chat: 'Conversa',
  Friends: 'Amigos',
  ServerSidebar: 'Barra lateral',
  CallOverlay: 'Chamada',
  AdminPanel: 'Painel do time',
  Observability: 'Observabilidade',
  Settings: 'Configurações',
  Profile: 'Perfil',
  Improvements: 'Melhorias'
}

const TARGETS: Record<string, string> = {
  desktop: 'Computador',
  web: 'Navegador',
  android: 'Android'
}

export const screenName = (screen: string): string => SCREENS[screen] ?? screen
export const phaseName = (phase: string): string =>
  phase === 'mount' ? 'Ao abrir' : 'Ao atualizar'
export const targetName = (target: string): string => TARGETS[target] ?? 'Outro'
export const versionName = (version: string): string =>
  version === 'outra' || !version ? 'Outra versão' : version

const STATUS: Record<number, string> = {
  400: 'pedido inválido',
  401: 'sem login',
  403: 'sem permissão',
  404: 'não encontrado',
  409: 'conflito',
  413: 'grande demais',
  429: 'pedidos demais',
  499: 'a pessoa desistiu',
  500: 'erro no servidor',
  502: 'serviço de fora falhou',
  503: 'fora do ar',
  504: 'demorou demais'
}

export const statusName = (status: number): string =>
  STATUS[status] ?? (status >= 500 ? 'erro no servidor' : 'pedido recusado')
