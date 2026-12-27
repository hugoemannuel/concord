import {
  siBattledotnet,
  siClaude,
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

// Fita do VS Code (viewBox 24).
const VSCODE_PATH =
  'M23.15 2.587L18.21.21a1.494 1.494 0 0 0-1.705.29l-9.46 8.63-4.12-3.128a.999.999 0 0 0-1.276.057L.327 7.261A1 1 0 0 0 .326 8.74L3.899 12 .326 15.26a1 1 0 0 0 .001 1.479L1.65 17.94a.999.999 0 0 0 1.276.057l4.12-3.128 9.46 8.63a1.492 1.492 0 0 0 1.704.29l4.942-2.377A1.5 1.5 0 0 0 24 20.06V3.939a1.5 1.5 0 0 0-.85-1.352zm-5.146 14.861L10.826 12l7.178-5.448v10.896z'

// Laço do Visual Studio (viewBox 24).
const VISUAL_STUDIO_PATH =
  'M17.5 2L8.9 10.1 3.7 6.2 1 7.6v8.8l2.7 1.4 5.2-3.9L17.5 22 23 19.5v-15L17.5 2zm0 5.6v8.8L11.7 12l5.8-4.4z'

// Arco ascendente do Antigravity (viewBox 24).
const ANTIGRAVITY_PATH =
  'M12 2.5L3 20.5h4.2l4.8-9.8 4.8 9.8H21L12 2.5zm0 11.2a2.3 2.3 0 1 0 0 4.6 2.3 2.3 0 0 0 0-4.6z'

// Terminal/código do OpenCode (viewBox 24).
const OPENCODE_PATH =
  'M3 4h18a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zm1.8 4.2L9 12l-4.2 3.8 1.4 1.5L11.9 12 6.2 6.7 4.8 8.2zm7.2 6.3h7v2h-7v-2z'

// Nó hexagonal do Codex (viewBox 24).
const CODEX_PATH =
  'M12 2l8.66 5v10L12 22l-8.66-5V7L12 2zm0 3.2L6.2 8.5v7l5.8 3.3 5.8-3.3v-7L12 5.2zm0 2.8a4 4 0 1 1 0 8 4 4 0 0 1 0-8z'

// Barbatana estilizada do Orca (viewBox 24).
const ORCA_PATH =
  'M4 18c2.2-7.5 8-12.5 15.5-13.5-2.6 3.2-3.5 6.4-2.8 10.2.4 1.9 1.3 3.1 2.3 3.8-4.4.8-9.8.6-15-.5zm10.2-6.8a1.4 1.4 0 1 0 0 2.8 1.4 1.4 0 0 0 0-2.8z'

// Logo por nome do jogo ou aplicativo (gameCatalog / desktopApps).
// Sem logo aqui cai no ícone de controle (jogo) ou código (app).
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
  'Rainbow Six Siege': siUbisoft.path,
  'Visual Studio Code': VSCODE_PATH,
  'Visual Studio': VISUAL_STUDIO_PATH,
  Antigravity: ANTIGRAVITY_PATH,
  OpenCode: OPENCODE_PATH,
  Codex: CODEX_PATH,
  Claude: siClaude.path,
  Orca: ORCA_PATH
}

/** Caminho SVG (viewBox 24) do logo do jogo ou app, ou undefined se não houver. */
export function gameIconPath(name: string): string | undefined {
  return GAME_ICONS[name]
}
