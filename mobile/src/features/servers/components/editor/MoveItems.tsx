import { useRouter } from 'expo-router'
import { StyleSheet, View } from 'react-native'
import { spacing } from '../../../../shared/theme/tokens'
import { MenuItem } from '../../../../shared/ui/MenuItem'
import { SelectField } from '../../../../shared/ui/SelectField'
import { useChannelMoves } from '../../hooks/useChannelMoves'
import { useChannelEditorStore } from '../../store/channelEditorStore'

const NO_CATEGORY = ''

/** Subir e descer o canal na lista. O menu continua aberto: dá para tocar várias vezes e ver a lista mudar atrás. */
export function ChannelMoveItems({ serverId, channelId }: { serverId: string; channelId: string }) {
  const moves = useChannelMoves(serverId)
  if (!moves) return null
  return (
    <>
      {moves.canMoveChannel(channelId, 'up') ? <MenuItem icon="chevron-up" label="Mover para cima" onPress={() => moves.moveChannel(channelId, 'up')} /> : null}
      {moves.canMoveChannel(channelId, 'down') ? <MenuItem icon="chevron-down" label="Mover para baixo" onPress={() => moves.moveChannel(channelId, 'down')} /> : null}
    </>
  )
}

/** A tela de arrastar canais e categorias; só depois de a organização chegar (antes não dá para gravar). */
export function OrganizeItem({ serverId }: { serverId: string }) {
  const router = useRouter()
  if (!useChannelMoves(serverId)) return null
  const open = (): void => {
    useChannelEditorStore.getState().close()
    router.push(`/servidor/${serverId}/organizar`)
  }
  return <MenuItem icon="swap-vertical-outline" label="Organizar canais" onPress={open} />
}

/** "Mover para categoria": some no servidor sem categorias. */
export function ChannelCategoryField({ serverId, channelId }: { serverId: string; channelId: string }) {
  const moves = useChannelMoves(serverId)
  if (!moves || moves.categories.length === 0) return null
  const options = [{ value: NO_CATEGORY, label: 'Sem categoria' }, ...moves.categories.map((c) => ({ value: c.id, label: c.name }))]
  return (
    <View style={styles.field}>
      <SelectField label="Mover para categoria" options={options} value={moves.categoryOf(channelId) ?? NO_CATEGORY} onChange={(id) => moves.setCategory(channelId, id || null)} />
    </View>
  )
}

/** Subir e descer a categoria inteira, com os canais dela. */
export function CategoryMoveItems({ serverId, categoryId }: { serverId: string; categoryId: string }) {
  const moves = useChannelMoves(serverId)
  if (!moves) return null
  return (
    <>
      {moves.canMoveCategory(categoryId, 'up') ? <MenuItem icon="chevron-up" label="Mover para cima" onPress={() => moves.moveCategory(categoryId, 'up')} /> : null}
      {moves.canMoveCategory(categoryId, 'down') ? <MenuItem icon="chevron-down" label="Mover para baixo" onPress={() => moves.moveCategory(categoryId, 'down')} /> : null}
    </>
  )
}

const styles = StyleSheet.create({ field: { paddingTop: spacing.xs } })
