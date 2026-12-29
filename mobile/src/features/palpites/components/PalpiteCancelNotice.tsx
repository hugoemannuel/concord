import { StyleSheet, Text, View } from 'react-native'
import { colors } from '../../../shared/theme/tokens'
import type { Palpite } from '../api/palpites'
import { cancelNotice } from '../lib/cancelamento'
import { nameInCall } from '../store/palpitesAviso'
import { usePalpitesStore } from '../store/palpitesStore'
import { parte, Pill } from './partes'

/** O pedido de cancelamento, no topo do painel: quem foi perguntado responde; quem pediu vê quantos já aceitaram. */
export function PalpiteCancelNotice({ palpite, myId, busy }: { palpite: Palpite; myId: string | undefined; busy: boolean }) {
  const notice = cancelNotice(palpite, myId, nameInCall)
  const { acceptCancel, refuseCancel } = usePalpitesStore.getState()
  if (!notice) return null
  return (
    <View accessibilityLiveRegion="polite" style={[parte.box, styles.warning]}>
      <Text style={parte.text}>{notice.text}</Text>
      {notice.ask ? (
        <View style={parte.row}>
          <Pill label="Aceitar" icon="checkmark" disabled={busy} onPress={() => void acceptCancel(palpite.id)} />
          <Pill label="Recusar" icon="close" disabled={busy} onPress={() => void refuseCancel(palpite.id)} />
        </View>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  warning: { borderWidth: 1, borderColor: colors.yellow }
})
