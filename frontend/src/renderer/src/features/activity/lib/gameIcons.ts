import {
  siBattledotnet,
  siCounterstrike,
  siDota2,
  siEpicgames,
  siLeagueoflegends,
  siPubg,
  siRoblox,
  siRockstargames,
  siUbisoft,
  siValorant
} from 'simple-icons'

// Rosto de creeper em grade 8x8 (viewBox 24): o simple-icons não tem o logo do
// Minecraft nem o da Mojang. Os buracos (olhos e boca) giram ao contrário do
// quadrado, para a regra de preenchimento padrão (nonzero) deixá-los vazados.
const MINECRAFT_PATH =
  'M0 0h24v24H0zM3 6v6h6V6zm12 0v6h6V6zM9 12v3H6v6h3v-3h6v3h3v-6h-3v-3z'

// Logo por nome do jogo (gameCatalog). Jogo sem logo aqui cai no ícone de controle.
// Sem o logo do próprio jogo no simple-icons, vale o da publicadora.
const GAME_ICONS: Readonly<Record<string, string>> = {
  VALORANT: siValorant.path,
  'League of Legends': siLeagueoflegends.path,
  'PUBG: BATTLEGROUNDS': siPubg.path,
  'Counter-Strike 2': siCounterstrike.path,
  Fortnite: siEpicgames.path,
  'Rocket League': siEpicgames.path,
  'Overwatch 2': siBattledotnet.path,
  Minecraft: MINECRAFT_PATH,
  Roblox: siRoblox.path,
  'Grand Theft Auto V': siRockstargames.path,
  'Dota 2': siDota2.path,
  'Rainbow Six Siege': siUbisoft.path
}

/** Caminho SVG (viewBox 24) do logo do jogo, ou undefined se não houver. */
export function gameIconPath(name: string): string | undefined {
  return GAME_ICONS[name]
}
