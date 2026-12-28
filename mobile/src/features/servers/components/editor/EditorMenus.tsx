import { Ionicons } from '@expo/vector-icons'
import { useRouter } from 'expo-router'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../../shared/theme/tokens'
import { ModalSheet } from '../../../../shared/ui/ModalSheet'
import { useNotifySettingsStore } from '../../../notifications/store/notifySettingsStore'
import type { Channel, ChannelCategory } from '../../api/channels'
import { isDeletableChannel } from '../../lib/channelDeletion'
import { channelTitle } from '../../lib/channelNames'
import { MarkChannelReadItem } from '../menu/MarkReadItems'
import { CategoryMoveItems, ChannelCategoryField, ChannelMoveItems } from './MoveItems'
import { useChannelEditorStore } from '../../store/channelEditorStore'

type Icon = keyof typeof Ionicons.glyphMap

function Item({ icon, label, danger, onPress }: { icon: Icon; label: string; danger?: boolean; onPress: () => void }) {
  const color = danger ? colors.textDanger : colors.textNormal
  return (
    <Pressable accessibilityRole="menuitem" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [styles.item, pressed && styles.pressed]}>
      <Text style={[styles.label, { color }]}>{label}</Text>
      <Ionicons name={icon} size={18} color={color} />
    </Pressable>
  )
}

/** Canal de sistema (#musica, #avisos) e sala de evento não se editam. */
export const isEditableChannel = (channel: Channel): boolean => !channel.is_system && !channel.managed

/** Segurar um canal na lista: notificações e, para quem gerencia canais, editar e deletar (o ChannelMenu do desktop). */
export function ChannelMenuSheet({ serverId, channel, canManage, canManageRoles }: { serverId: string; channel: Channel; canManage: boolean; canManageRoles: boolean }) {
  const { open, close } = useChannelEditorStore.getState()
  const router = useRouter()
  const editable = canManage && isEditableChannel(channel)
  return (
    <ModalSheet title={channelTitle(channel)} onClose={close}>
      <View accessibilityRole="menu" style={styles.list}>
        <MarkChannelReadItem channelId={channel.id} serverId={serverId} onDone={close} />
        {channel.type !== 'voice' ? (
          <Item
            icon="notifications-outline"
            label="Notificações do canal"
            onPress={() => {
              close()
              useNotifySettingsStore.getState().openModal({ serverId, channelId: channel.id, name: channel.name, kind: channel.type === 'forum' ? 'forum' : undefined })
            }}
          />
        ) : null}
        {canManage ? <ChannelMoveItems serverId={serverId} channelId={channel.id} /> : null}
        {editable ? <Item icon="pencil-outline" label="Editar canal" onPress={() => open({ kind: 'edit-channel', serverId, channel })} /> : null}
        {canManageRoles && isEditableChannel(channel) ? (
          <Item
            icon="lock-closed-outline"
            label="Permissões"
            onPress={() => {
              close()
              router.push(`/servidor/${serverId}/permissoes/canal/${channel.id}`)
            }}
          />
        ) : null}
        {canManage && isDeletableChannel(channel) ? <Item icon="trash-outline" label="Deletar canal" danger onPress={() => open({ kind: 'delete-channel', serverId, channel })} /> : null}
      </View>
      {canManage ? <ChannelCategoryField serverId={serverId} channelId={channel.id} /> : null}
    </ModalSheet>
  )
}

/** Segurar o título de uma categoria (quem gerencia canais): criar canal nela, editar e excluir. */
export function CategoryMenuSheet({ serverId, category, canManageRoles }: { serverId: string; category: ChannelCategory; canManageRoles: boolean }) {
  const { open, close } = useChannelEditorStore.getState()
  const router = useRouter()
  return (
    <ModalSheet title={category.name} onClose={close}>
      <View accessibilityRole="menu" style={styles.list}>
        <Item icon="add" label="Criar canal" onPress={() => open({ kind: 'create-channel', serverId, categoryId: category.id })} />
        <CategoryMoveItems serverId={serverId} categoryId={category.id} />
        <Item icon="pencil-outline" label="Editar categoria" onPress={() => open({ kind: 'edit-category', serverId, category })} />
        {canManageRoles ? (
          <Item
            icon="lock-closed-outline"
            label="Permissões da categoria"
            onPress={() => {
              close()
              router.push(`/servidor/${serverId}/permissoes/categoria/${category.id}`)
            }}
          />
        ) : null}
        <Item icon="trash-outline" label="Excluir categoria" danger onPress={() => open({ kind: 'delete-category', serverId, category })} />
      </View>
    </ModalSheet>
  )
}

const styles = StyleSheet.create({
  list: { borderRadius: radius.md, overflow: 'hidden', backgroundColor: colors.bgInput },
  item: { minHeight: MIN_TOUCH + 8, flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.lg },
  pressed: { backgroundColor: colors.bgAccent },
  label: { flex: 1, fontSize: fontSize.md, fontWeight: '500' }
})
