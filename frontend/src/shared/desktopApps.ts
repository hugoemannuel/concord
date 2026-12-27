// Aplicativos desktop que a Salinha reconhece pelo processo ("Em atividade").
// Só o que está aqui vira atividade: processo desconhecido nunca sai do PC.
// Puro: usado pelo main (detecção em Windows e Linux) e pelo renderer (cor).

export type ActivityPlatform = 'win32' | 'linux'

export interface DesktopAppDefinition {
  /** Nome exibido na atividade. */
  name: string
  /** Executáveis no Windows (minúsculos). */
  winExes: string[]
  /** Nomes de processo no Linux (minúsculos, incluindo truncamento de 15 chars do comm). */
  linuxProcs: string[]
  /** Cor de destaque do card e do ícone. */
  accent: string
}

export const DESKTOP_APPS: readonly DesktopAppDefinition[] = [
  {
    name: 'Visual Studio Code',
    winExes: ['code.exe', 'code - insiders.exe'],
    linuxProcs: ['code', 'code-insiders'],
    accent: '#007acc'
  },
  {
    name: 'Visual Studio',
    winExes: ['devenv.exe'],
    linuxProcs: [],
    accent: '#a672ff'
  },
  {
    name: 'Antigravity',
    winExes: ['antigravity.exe'],
    linuxProcs: ['antigravity', 'antigravity-app'],
    accent: '#4285f4'
  },
  {
    name: 'OpenCode',
    winExes: ['opencode.exe', 'opencode-desktop.exe'],
    // No Linux, /proc/<pid>/comm trunca em 15 caracteres ("opencode-deskto").
    linuxProcs: ['opencode-desktop', 'opencode-deskto', 'opencode'],
    accent: '#10b981'
  },
  {
    name: 'Codex',
    winExes: ['codex.exe'],
    linuxProcs: ['codex', 'codex-desktop'],
    accent: '#10a37f'
  },
  {
    name: 'Claude',
    winExes: ['claude.exe'],
    linuxProcs: ['claude-desktop', 'claude'],
    accent: '#d97757'
  },
  {
    name: 'Orca',
    winExes: ['orca.exe'],
    // Não inclui "orca" puro no Linux para não confundir com o leitor de tela do GNOME.
    linuxProcs: ['orca-ide', 'stably-orca'],
    accent: '#38bdf8'
  }
]

const BY_WIN_EXE: ReadonlyMap<string, DesktopAppDefinition> = new Map(
  DESKTOP_APPS.flatMap((app) => app.winExes.map((exe) => [exe, app] as const))
)

const BY_LINUX_PROC: ReadonlyMap<string, DesktopAppDefinition> = new Map(
  DESKTOP_APPS.flatMap((app) => app.linuxProcs.map((proc) => [proc, app] as const))
)

/** O aplicativo desktop correspondente ao processo, conforme o sistema operacional. */
export function appForProcess(
  proc: string,
  platform: ActivityPlatform = 'win32'
): DesktopAppDefinition | undefined {
  const key = proc.trim().toLowerCase()
  return platform === 'linux' ? BY_LINUX_PROC.get(key) : BY_WIN_EXE.get(key)
}

/** O primeiro aplicativo desktop do catálogo entre os processos em andamento, ou undefined. */
export function detectDesktopApp(
  runningProcs: readonly string[],
  platform: ActivityPlatform = 'win32'
): DesktopAppDefinition | undefined {
  for (const proc of runningProcs) {
    const app = appForProcess(proc, platform)
    if (app) return app
  }
  return undefined
}

/** Cor de destaque do aplicativo pelo nome (ou undefined se não for do catálogo). */
export function appAccent(name: string): string | undefined {
  return DESKTOP_APPS.find((app) => app.name === name)?.accent
}
