import { StyleSheet, View } from 'react-native'
import { spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { useApoioStore } from '../../apoio/store/apoioStore'
import { useBadgeStore } from '../store/badgeStore'

/** Na Coração da Salinha, abre o ranking da campanha (o top 10 final depois de fechar). */
export function CoracaoWinnersLink({ category }: { category: string }) {
  if (category !== 'coracao') return null
  const open = async (): Promise<void> => {
    useBadgeStore.getState().closeModal()
    const store = useApoioStore.getState()
    await store.load()
    store.show()
  }
  return (
    <View style={styles.box}>
      <Button title="Ver os 10" variant="secondary" onPress={() => void open()} />
    </View>
  )
}

const styles = StyleSheet.create({
  box: { marginTop: spacing.md, alignSelf: 'flex-start' }
})
