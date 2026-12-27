import { execFile } from 'child_process'
import {
  detectDesktopApp,
  type ActivityPlatform
} from '../../shared/desktopApps'
import { detectGame, exesNeedingWindow, withoutHiddenGames } from '../../shared/gameCatalog'
import { detectSteamGame, type SteamGame } from './steamGames'
import { exesWithVisibleWindow } from './visibleWindows'

// "Em atividade": olha os processos em andamento (como o Discord, não só a
// janela da frente) e avisa quando um jogo ou app desktop do catálogo abre ou
// fecha (Windows e Linux).

export type DetectedActivityKind = 'game' | 'app'

export interface DetectedGame {
  name: string
  /** Ausente = 'game' (compatível com versões anteriores). */
  kind?: DetectedActivityKind
  /** Unix em ms de quando a Salinha o viu abrir. */
  startedAt: number
  /** appid e ícone na Steam; só em jogos da Steam fora do catálogo. */
  appId?: number
  iconHash?: string
}

const POLL_INTERVAL_MS = 15_000

/** Saída de `tasklist /fo csv /nh` → nomes dos executáveis. */
export function parseTasklist(output: string): string[] {
  const names: string[] = []
  for (const line of output.split(/\r?\n/)) {
    const match = /^"([^"]+)"/.exec(line)
    if (match) names.push(match[1])
  }
  return names
}

/** Saída de `ps -e -o comm=` (Linux) → nomes dos processos. */
export function parsePsComm(output: string): string[] {
  return output
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
}

function detectCatalogGame(runningExes: readonly string[], platform: ActivityPlatform) {
  if (platform === 'win32') return detectGame(runningExes)
  return detectGame(runningExes.map((proc) => (proc.endsWith('.exe') ? proc : `${proc}.exe`)))
}

function sameDetected(a: DetectedGame | null, b: DetectedGame | null): boolean {
  return a?.name === b?.name && (a?.kind ?? 'game') === (b?.kind ?? 'game')
}

/**
 * Mantém o início se for a mesma atividade; senão, começa agora (ou some).
 * Prioridade: jogo do catálogo > jogo da Steam > aplicativo desktop.
 */
export function nextGame(
  previous: DetectedGame | null,
  runningExes: readonly string[],
  now: number,
  steamGame: SteamGame | null = null,
  platform: ActivityPlatform = 'win32'
): DetectedGame | null {
  const catalog = detectCatalogGame(runningExes, platform)
  if (catalog) {
    const candidate: DetectedGame = { name: catalog.name, startedAt: now }
    return sameDetected(previous, candidate) ? previous : candidate
  }
  if (steamGame) {
    const candidate: DetectedGame = {
      name: steamGame.name,
      startedAt: now,
      appId: steamGame.appId,
      ...(steamGame.iconHash ? { iconHash: steamGame.iconHash } : {})
    }
    return sameDetected(previous, candidate) ? previous : candidate
  }
  const app = detectDesktopApp(runningExes, platform)
  if (!app) return null
  const candidate: DetectedGame = { name: app.name, kind: 'app', startedAt: now }
  return sameDetected(previous, candidate) ? previous : candidate
}

/**
 * Tira os jogos que só contam com janela (Roblox) e estão sem ela: o processo
 * fica vivo em segundo plano depois de fechado. Só pergunta pelas janelas
 * (`checkWindows`) quando um desses está em andamento.
 */
export async function visibleGameExes(
  runningExes: string[],
  checkWindows: (exes: string[]) => Promise<Set<string>>
): Promise<string[]> {
  const needing = exesNeedingWindow(runningExes)
  if (needing.length === 0) return runningExes
  return withoutHiddenGames(runningExes, await checkWindows(needing))
}

function listProcessesWin(): Promise<string[]> {
  return new Promise((resolve) => {
    execFile(
      'tasklist',
      ['/fo', 'csv', '/nh'],
      { windowsHide: true, maxBuffer: 8 * 1024 * 1024 },
      (error, stdout) => resolve(error ? [] : parseTasklist(stdout))
    )
  })
}

function listProcessesLinux(): Promise<string[]> {
  return new Promise((resolve) => {
    execFile('ps', ['-e', '-o', 'comm='], { maxBuffer: 4 * 1024 * 1024 }, (error, stdout) =>
      resolve(error ? [] : parsePsComm(stdout))
    )
  })
}

async function sampleActivity(
  previous: DetectedGame | null,
  platform: ActivityPlatform
): Promise<DetectedGame | null> {
  if (platform === 'linux') {
    return nextGame(previous, await listProcessesLinux(), Date.now(), null, 'linux')
  }
  const [running, steamGame] = await Promise.all([listProcessesWin(), detectSteamGame()])
  const exes = await visibleGameExes(running, exesWithVisibleWindow)
  return nextGame(previous, exes, Date.now(), steamGame, 'win32')
}

/** Plataforma com detecção de atividade suportada, ou null (ex.: macOS). */
export function supportedPlatform(platform: NodeJS.Platform): ActivityPlatform | null {
  return platform === 'win32' || platform === 'linux' ? platform : null
}

let timer: NodeJS.Timeout | null = null
let current: DetectedGame | null = null

/** Windows e Linux. `onChange` roda quando o jogo ou app muda (null = parou). */
export function startGameDetector(
  onChange: (game: DetectedGame | null) => void,
  sample: (prev: DetectedGame | null, p: ActivityPlatform) => Promise<DetectedGame | null> = sampleActivity
): void {
  const platform = supportedPlatform(process.platform)
  if (timer || !platform) return
  const tick = async (): Promise<void> => {
    const next = await sample(current, platform)
    if (sameDetected(next, current)) return
    current = next
    onChange(next)
  }
  void tick()
  timer = setInterval(() => void tick(), POLL_INTERVAL_MS)
}

export function stopGameDetector(onChange?: (game: DetectedGame | null) => void): void {
  if (timer) clearInterval(timer)
  timer = null
  if (current) {
    current = null
    onChange?.(null)
  }
}

/** Jogo ou app atual (para quem liga o detector depois da janela abrir). */
export function currentGame(): DetectedGame | null {
  return current
}
