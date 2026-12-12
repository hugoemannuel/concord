/** Um servidor de jogo da Salinha (os mesmos dados do desktop). */
export interface GameServer {
  id: string
  name: string
  version: string
  /** O que a pessoa cola no jogo (sem porta). */
  address: string
  /** Só quando o jogo pede a porta à parte (ex.: Terraria). */
  port?: number
}

/** Rota da tela dos servidores de jogos. */
export const GAME_SERVERS_ROUTE = '/servidores-de-jogos'

/** Para acrescentar um jogo, basta uma linha nova aqui. */
export const GAME_SERVERS: readonly GameServer[] = [
  { id: 'minecraft', name: 'Minecraft', version: 'Java 26.3', address: 'mine-salinha.bhrx.com.br' },
  { id: 'terraria', name: 'Terraria', version: '1.4.6.2', address: 'terraria-salinha.bhrx.com.br', port: 7777 }
]

/** "1 servidor", "2 servidores". */
export function serverCountText(count: number): string {
  return `${count} ${count === 1 ? 'servidor' : 'servidores'}`
}
