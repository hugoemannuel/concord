// Regras da atualização do APK (ADR 0084): o que fazer ao ver o android.json da release `android`.

/** O android.json publicado ao lado do APK (scripts/mobile-build.mjs). */
export interface UpdateManifest {
  versionCode: number
  apk: string
  /** Abaixo desta versão o app só volta a funcionar atualizado (ADR 0158). Sem ela, a atualização é opcional. */
  minVersionCode?: number
}

export type UpdateAction = 'download' | 'offer' | 'require' | 'none'

const isVersion = (value: unknown): value is number => Number.isInteger(value) && (value as number) > 0

/** Com o app aberto, confere no máximo 1 vez por hora. */
export const CHECK_INTERVAL_MS = 3_600_000

/** Só aceita versão inteira positiva e APK em https; qualquer outra coisa é "sem atualização". */
export function parseManifest(data: unknown): UpdateManifest | null {
  if (!data || typeof data !== 'object') return null
  const { versionCode, apk, minVersionCode } = data as Record<string, unknown>
  if (!isVersion(versionCode)) return null
  if (typeof apk !== 'string' || !apk.startsWith('https://')) return null
  // Mínima acima da publicada prenderia todo mundo numa tela sem saída: ignora.
  const required = isVersion(minVersionCode) && minVersionCode <= versionCode
  return required ? { versionCode, apk, minVersionCode } : { versionCode, apk }
}

/** Abaixo da mínima, obriga. Senão, ao abrir o app baixa sozinho; com ele aberto, oferece (menos a versão que a pessoa dispensou). */
export function decideAction(input: {
  installed: number | null
  remote: UpdateManifest | null
  coldStart: boolean
  dismissedVersion: number | null
}): UpdateAction {
  const { installed, remote, coldStart, dismissedVersion } = input
  if (installed === null || !remote || remote.versionCode <= installed) return 'none'
  if (installed < (remote.minVersionCode ?? 0)) return 'require'
  if (coldStart) return 'download'
  return dismissedVersion === remote.versionCode ? 'none' : 'offer'
}

export function shouldCheck(lastCheckAt: number | null, now: number, coldStart: boolean): boolean {
  if (coldStart || lastCheckAt === null) return true
  return now - lastCheckAt >= CHECK_INTERVAL_MS
}
