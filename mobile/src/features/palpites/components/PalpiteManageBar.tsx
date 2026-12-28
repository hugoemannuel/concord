import { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { colors, spacing } from '../../../shared/theme/tokens'
import type { Palpite } from '../api/palpites'
import { hasManageAction, type ManageActions } from '../lib/gerenciar'
import { optionLabel } from '../lib/palpites'
import { usePalpitesStore } from '../store/palpitesStore'
import { parte, PartTitle, Pill } from './partes'

interface Props {
  palpite: Palpite
  /** O que quem pede pode fazer (ver manageActions). */
  actions: ManageActions
  busy: boolean
}

/** "Qual opção ganhou?": as duas opções e o voltar. */
function ChooseWinner({ palpite, busy, onBack }: { palpite: Palpite; busy: boolean; onBack: () => void }) {
  return (
    <View style={parte.stack}>
      <Text style={parte.strong}>Qual opção ganhou?</Text>
      <View style={parte.row}>
        {(['a', 'b'] as const).map((o) => (
          <Pill key={o} label={optionLabel(palpite, o)} icon="trophy-outline" disabled={busy} onPress={() => void usePalpitesStore.getState().resolve(palpite.id, o)} />
        ))}
        <Pill label="Voltar" onPress={onBack} />
      </View>
    </View>
  )
}

/**
 * Para quem abriu ou quem transmite: travar, marcar resultado (só no manual) e cancelar. Quem modera a chamada só
 * cancela. Fica separado, embaixo. Sem nada para fazer, não aparece.
 */
export function PalpiteManageBar({ palpite, actions, busy }: Props) {
  const [choosing, setChoosing] = useState(false)
  const { lock, cancel } = usePalpitesStore.getState()
  if (!hasManageAction(actions)) return null
  return (
    <View style={[parte.stack, styles.section]}>
      <PartTitle text="Gerenciar" />
      {choosing ? (
        <ChooseWinner palpite={palpite} busy={busy} onBack={() => setChoosing(false)} />
      ) : (
        <View style={parte.row}>
          {actions.lock ? <Pill label="Travar" icon="lock-closed-outline" disabled={busy} onPress={() => void lock(palpite.id)} /> : null}
          {actions.resolve ? <Pill label="Marcar resultado" icon="trophy-outline" disabled={busy} onPress={() => setChoosing(true)} /> : null}
          {actions.cancel ? <Pill label={actions.cancelRequest ? 'Pedir cancelamento' : 'Cancelar'} icon="close" disabled={busy} onPress={() => void cancel(palpite.id)} /> : null}
        </View>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  section: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.borderNormal, paddingTop: spacing.md }
})
