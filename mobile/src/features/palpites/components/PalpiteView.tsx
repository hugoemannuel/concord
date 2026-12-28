import { useState } from 'react'
import { View } from 'react-native'
import type { Palpite, PalpiteOption, PointsView } from '../api/palpites'
import { DEFAULT_EXCESS, myOutlook } from '../lib/excedente'
import { manageActions } from '../lib/gerenciar'
import { hasStakePoints, isActive } from '../lib/palpites'
import { PalpiteCancelNotice } from './PalpiteCancelNotice'
import { PalpiteExcessChoice } from './PalpiteExcessChoice'
import { PalpiteHeader } from './PalpiteHeader'
import { PalpiteManageBar } from './PalpiteManageBar'
import { PalpiteMySummary } from './PalpiteMySummary'
import { PalpiteOptions } from './PalpiteOptions'
import { PalpiteStakeBar } from './PalpiteStakeBar'
import { parte } from './partes'

/** Aberto, 1 contra 1, com o palpite da pessoa no lado mais pesado. */
function needsExcessChoice(p: Palpite): boolean {
  if (p.status !== 'open' || !p.my) return false
  return myOutlook(p, p.my.option, 0, p.my.excess ?? DEFAULT_EXCESS).unbalanced
}

interface Props {
  palpite: Palpite
  points: PointsView | null
  myId: string | undefined
  canModerate: boolean
  busy: boolean
}

/**
 * O palpite: pergunta e estado, as opções, o resumo do palpite da pessoa, o aviso do 1 contra 1 desbalanceado, os
 * valores e, separado embaixo, o que quem abriu ou transmite pode fazer.
 */
export function PalpiteView({ palpite, points, myId, canModerate, busy }: Props) {
  const [picked, setPicked] = useState<PalpiteOption | null>(null)
  const playing = palpite.status === 'open' && points?.can_play ? points : null
  const option = palpite.my?.option ?? picked
  return (
    <View style={parte.stack}>
      <PalpiteCancelNotice palpite={palpite} myId={myId} busy={busy} />
      <PalpiteHeader palpite={palpite} />
      <PalpiteOptions palpite={palpite} selected={option} canPick={playing !== null && hasStakePoints(playing)} onPick={setPicked} />
      <PalpiteMySummary palpite={palpite} />
      {palpite.my && needsExcessChoice(palpite) ? <PalpiteExcessChoice palpite={palpite} my={palpite.my} busy={busy} /> : null}
      {playing ? <PalpiteStakeBar palpite={palpite} option={option} points={playing} busy={busy} /> : null}
      {isActive(palpite) ? <PalpiteManageBar palpite={palpite} actions={manageActions(palpite, myId, canModerate)} busy={busy} /> : null}
    </View>
  )
}
