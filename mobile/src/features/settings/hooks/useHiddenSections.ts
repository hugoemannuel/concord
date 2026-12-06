import { useEffect, useState } from 'react'
import { fetchCredits } from '../../creditos/api/creditos'
import { sectionVisible } from '../../creditos/lib/creditos'
import { fetchRiotAccount } from '../../riot/api/riot'
import type { SettingsSectionId } from '../lib/settingsNav'

/** As seções que só aparecem quando o servidor as liga (Créditos e Contas de jogo); escondidas até responder. */
export function useHiddenSections(): ReadonlySet<SettingsSectionId> {
  const [hidden, setHidden] = useState<ReadonlySet<SettingsSectionId>>(() => new Set(['creditos', 'games']))
  useEffect(() => {
    let alive = true
    const show = (id: SettingsSectionId): void => {
      if (alive) setHidden((prev) => new Set([...prev].filter((h) => h !== id)))
    }
    fetchCredits()
      .then((v) => sectionVisible(v) && show('creditos'))
      .catch(() => {})
    fetchRiotAccount()
      .then((v) => v.enabled && show('games'))
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [])
  return hidden
}
