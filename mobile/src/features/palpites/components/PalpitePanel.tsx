import { useState } from 'react'
import { Text, View } from 'react-native'
import { Button } from '../../../shared/ui/Button'
import { ModalSheet } from '../../../shared/ui/ModalSheet'
import { pontosNumero } from '../../creditos/lib/pontos'
import type { PointsView } from '../api/palpites'
import { usePalpitePanel, type PalpitePanelView } from '../hooks/usePalpitePanel'
import { blockedMessage, isActive, POINTS_NOTE } from '../lib/palpites'
import { balanceOf } from '../lib/saldo'
import { usePalpitesStore } from '../store/palpitesStore'
import { CriarPalpiteForm } from './CriarPalpiteForm'
import { PalpiteView } from './PalpiteView'
import { parte } from './partes'

/** Embaixo do painel: o saldo (o dos pontos comprados) e o aviso de que pontos não são dinheiro. */
function Balance({ points }: { points: PointsView }) {
  return (
    <View style={parte.tight}>
      <Text style={parte.strong}>Seus pontos: {pontosNumero(balanceOf(points))}</Text>
      <Text style={parte.small}>{POINTS_NOTE}</Text>
    </View>
  )
}

/** O palpite da live, ou o convite para abrir um. */
function PanelBody({ panel, onCreate }: { panel: PalpitePanelView; onCreate: () => void }) {
  const { palpite, points, error, busy, myId, canModerate } = panel
  const blocked = points && !points.can_play ? blockedMessage(points.blocked) : ''
  const canCreate = Boolean(points?.can_play) && !(palpite && isActive(palpite))
  return (
    <View style={parte.stack}>
      {palpite ? <PalpiteView key={palpite.id} palpite={palpite} points={points} myId={myId} canModerate={canModerate} busy={busy} /> : <Text style={parte.muted}>Nenhum palpite nessa live ainda.</Text>}
      {error ? (
        <Text accessibilityRole="alert" style={parte.error}>
          {error}
        </Text>
      ) : null}
      {blocked ? <Text style={parte.muted}>{blocked}</Text> : null}
      {canCreate ? <Button title="Abrir palpite" disabled={busy} onPress={onCreate} /> : null}
      {points ? <Balance points={points} /> : null}
    </View>
  )
}

function OpenPanel({ panel }: { panel: PalpitePanelView }) {
  const [creating, setCreating] = useState(false)
  const { hidePanel, clearError } = usePalpitesStore.getState()
  const toggle = (on: boolean) => (): void => {
    clearError()
    setCreating(on)
  }
  if (!creating) {
    return (
      <ModalSheet title="Palpite" onClose={hidePanel}>
        <PanelBody panel={panel} onCreate={toggle(true)} />
      </ModalSheet>
    )
  }
  return (
    <ModalSheet title="Abrir palpite" onClose={toggle(false)}>
      <CriarPalpiteForm sharer={panel.sharer} windows={panel.points?.windows} autoModes={panel.autoModes} busy={panel.busy} error={panel.error} onSubmit={panel.submit} onClose={toggle(false)} />
    </ModalSheet>
  )
}

/** O painel do palpite de uma live, como folha de baixo (a do desktop em tela estreita), por cima de qualquer tela. */
export function PalpitePanel() {
  const panel = usePalpitePanel()
  return panel ? <OpenPanel key={panel.sharer.id} panel={panel} /> : null
}
