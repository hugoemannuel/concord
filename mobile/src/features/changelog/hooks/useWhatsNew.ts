import { useEffect, useState } from 'react'
import { fetchChangelog, type ChangelogRelease } from '../api/changelog'
import { buildDate } from '../lib/buildDate'
import { gateView, releaseOfBuild, seenToWrite, type GateView } from '../lib/releaseGate'
import { readSeenVersion, writeSeenVersion } from '../lib/seenVersion'

interface Loaded {
  releases: ChangelogRelease[]
  seen: string | null
}

/** As novidades desde a última versão vista neste aparelho. `view` é null enquanto carrega. */
export function useWhatsNew(): { view: GateView | null; markSeen: (version: string) => void } {
  const [data, setData] = useState<Loaded | null>(null)

  useEffect(() => {
    let alive = true
    // Sem rede: nada aparece e nada é gravado.
    void Promise.all([fetchChangelog().catch(() => []), readSeenVersion()]).then(([releases, seen]) => {
      if (alive) setData({ releases, seen })
    })
    return () => {
      alive = false
    }
  }, [])

  const view = data ? gateView(data.releases, releaseOfBuild(data.releases, buildDate()), data.seen) : null
  const toWrite = view && seenToWrite(view, data?.seen ?? null)
  useEffect(() => {
    if (toWrite) void writeSeenVersion(toWrite)
  }, [toWrite])

  const markSeen = (version: string): void => {
    void writeSeenVersion(version)
    setData((d) => d && { ...d, seen: version })
  }
  return { view, markSeen }
}
