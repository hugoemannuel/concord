import { useEffect } from 'react'
import { sectionVisible } from '../../creditos/lib/creditos'
import { useCreditosStore } from '../../creditos/store/creditosStore'
import { loadGameAccounts, useGameAccountsEnabled } from '../../jogos/store/contasDeJogo'
import type { SettingsSectionId } from '../lib/settingsNav'

/** As seções que só aparecem quando o servidor as liga (Pontos e Contas de jogo); escondidas até responder. */
export function useHiddenSections(): ReadonlySet<SettingsSectionId> {
  const credits = useCreditosStore((s) => sectionVisible(s.view))
  const games = useGameAccountsEnabled()
  useEffect(() => {
    void useCreditosStore.getState().load()
    void loadGameAccounts()
  }, [])
  const hidden = new Set<SettingsSectionId>()
  if (!credits) hidden.add('creditos')
  if (!games) hidden.add('games')
  return hidden
}
