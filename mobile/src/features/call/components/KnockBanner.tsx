import { StyleSheet, View } from 'react-native'
import { spacing } from '../../../shared/theme/tokens'
import { Banner } from '../../../shared/ui/Banner'
import { Button } from '../../../shared/ui/Button'
import { KNOCK_COPY } from '../lib/knockCopy'
import { askToJoin, cancelAsk } from '../lib/knockFlow'
import { useKnockStore } from '../store/knockStore'

/** Tentei entrar numa sala trancada: "Pedir para entrar" e, depois de pedir, a espera com "Cancelar pedido". */
export function KnockBanner() {
  const mine = useKnockStore((s) => s.mine)
  if (!mine) return null
  const waiting = mine.status === 'waiting'
  return (
    <View style={styles.box}>
      <Banner message={waiting ? KNOCK_COPY.waiting : `${KNOCK_COPY.locked} ${mine.target.name}`} />
      {waiting ? (
        <Button title={KNOCK_COPY.cancel} variant="secondary" onPress={cancelAsk} />
      ) : (
        <>
          <Button title={KNOCK_COPY.ask} onPress={() => void askToJoin()} />
          <Button title={KNOCK_COPY.dismiss} variant="secondary" onPress={() => useKnockStore.getState().clearMine()} />
        </>
      )}
    </View>
  )
}

const styles = StyleSheet.create({ box: { gap: spacing.sm, padding: spacing.md } })
