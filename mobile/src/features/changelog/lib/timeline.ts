import type { ChangelogRelease } from '../api/changelog'

export type TimelineItem =
  | { kind: 'release'; release: ChangelogRelease; current: boolean }
  /** Versões seguidas sem nada a contar, numa linha só. */
  | { kind: 'quiet'; versions: string[] }

/** Compara versões `x.y.z` número a número (0.10.0 > 0.9.9). */
export function compareVersions(a: string, b: string): number {
  const pa = a.split('.').map(Number)
  const pb = b.split('.').map(Number)
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const diff = (pa[i] ?? 0) - (pb[i] ?? 0)
    if (diff !== 0) return diff
  }
  return 0
}

const isQuiet = (release: ChangelogRelease, current: string | null): boolean =>
  release.version !== current && release.entries.length === 0 && !release.summary

/**
 * Linha do tempo das versões, da mais nova para a mais antiga. `current` é a
 * versão deste app (releaseOfBuild), que sempre aparece, com ou sem notas; null
 * enquanto não se sabe (nenhuma fica marcada).
 */
export function buildTimeline(releases: ChangelogRelease[], current: string | null): TimelineItem[] {
  const items: TimelineItem[] = []
  for (const release of releases) {
    const last = items.at(-1)
    if (!isQuiet(release, current)) {
      items.push({ kind: 'release', release, current: release.version === current })
    } else if (last?.kind === 'quiet') {
      last.versions.push(release.version)
    } else {
      items.push({ kind: 'quiet', versions: [release.version] })
    }
  }
  return items
}
