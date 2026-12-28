import { useEffect, useState } from 'react'
import { sectionVisible } from '../../creditos/lib/creditos'
import { useCreditosStore } from '../../creditos/store/creditosStore'
import { fetchRiotAccount } from '../../riot/api/riot'
import type { SettingsSectionId } from '../lib/settingsNav'

/** As seções que só aparecem quando o servidor as liga (Pontos e Contas de jogo); escondidas até responder. */
export function useHiddenSections(): ReadonlySet<SettingsSectionId> {
  const credits = useCreditosStore((s) => sectionVisible(s.view))
  const [games, setGames] = useState(false)
  useEffect(() => {
    let alive = true
    void useCreditosStore.getState().load()
    fetchRiotAccount()
      .then((v) => alive && setGames(v.enabled))
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [])
  const hidden = new Set<SettingsSectionId>()
  if (!credits) hidden.add('creditos')
  if (!games) hidden.add('games')
  return hidden
}
