/** Um servidor de jogo da Salinha (os mesmos dados do desktop). */
export interface GameServer {
  id: string
  name: string
  version: string
  /** O que a pessoa cola no jogo (sem porta). */
  address: string
  /** Só quando o jogo pede a porta à parte (ex.: Terraria). */
  port?: number
  /** Link do instalador de mods (Windows), quando o servidor pede mods. */
  installerUrl?: string
  /** Uma linha de apoio no card (ex.: como entrar pelo Bedrock). */
  note?: string
}

/** Instalador de mods do Cobbleverse (Windows): o card e o anúncio usam o mesmo link. */
export const COBBLEVERSE_INSTALLER_URL = 'https://salinha.bhrx.com.br/cobbleverse/instalar-cobbleverse.bat'

/** Rota da tela dos servidores de jogos. */
export const GAME_SERVERS_ROUTE = '/servidores-de-jogos'

/** Para acrescentar um jogo, basta uma linha nova aqui. */
export const GAME_SERVERS: readonly GameServer[] = [
  {
    id: 'minecraft',
    name: 'Minecraft',
    version: 'Java 26.3 e Bedrock',
    address: 'mine-salinha.bhrx.com.br',
    note: 'No Bedrock (celular e Windows), use o mesmo endereço. A porta já vem preenchida.'
  },
  { id: 'terraria', name: 'Terraria', version: '1.4.6.2', address: 'terraria-salinha.bhrx.com.br', port: 7777 },
  {
    id: 'cobbleverse',
    name: 'Minecraft Cobbleverse',
    version: 'Java 1.21.1',
    address: 'cobbleverse-salinha.bhrx.com.br',
    installerUrl: COBBLEVERSE_INSTALLER_URL
  }
]

/** "1 servidor", "2 servidores". */
export function serverCountText(count: number): string {
  return `${count} ${count === 1 ? 'servidor' : 'servidores'}`
}
