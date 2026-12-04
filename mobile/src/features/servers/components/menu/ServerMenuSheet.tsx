import { Ionicons } from '@expo/vector-icons'
import { useRouter } from 'expo-router'
import { useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { showToast } from '../../../../shared/store/toastStore'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../../shared/theme/tokens'
import { ConfirmSheet } from '../../../../shared/ui/ConfirmSheet'
import { ModalSheet } from '../../../../shared/ui/ModalSheet'
import { useNotifySettingsStore } from '../../../notifications/store/notifySettingsStore'
import { deleteServer, leaveServer, type Server } from '../../api/servers'
import { useServerAccess } from '../../hooks/useServerAccess'
import { useServerSettingsAccess } from '../../hooks/useServerSettingsAccess'
import { appServerSections } from '../../lib/appServerSettings'
import { nicknameNames } from '../../lib/memberSettings'
import { serverDisplayName } from '../../lib/serverNames'
import { useServerMembersStore } from '../../store/serverMembersStore'
import { useAuthStore } from '../../../auth/store/authStore'
import { NicknameSheet } from '../moderation/NicknameSheet'
import { Perm } from '../../lib/permissions'
import { useChannelEditorStore } from '../../store/channelEditorStore'
import { useServersStore } from '../../store/serversStore'
import { InviteSheet } from '../invite/InviteSheet'

type Panel = 'menu' | 'invite' | 'leave' | 'delete' | 'nickname'
type Icon = keyof typeof Ionicons.glyphMap

const errorText = (err: unknown, fallback: string): string => (err instanceof Error && err.message ? err.message : fallback)

function Item({ icon, label, tone, onPress }: { icon: Icon; label: string; tone?: 'brand' | 'danger'; onPress: () => void }) {
  const color = tone === 'danger' ? colors.textDanger : tone === 'brand' ? colors.textBrand : colors.textNormal
  return (
    <Pressable accessibilityRole="menuitem" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [styles.item, pressed && styles.pressed]}>
      <Text style={[styles.label, { color }]}>{label}</Text>
      <Ionicons name={icon} size={18} color={color} />
    </Pressable>
  )
}

/** Sair ou apagar deu certo: some da lista (a tela volta ao primeiro servidor ou às DMs). */
async function removeAfter(action: Promise<void>, server: Server, fallback: string, success?: string): Promise<void> {
  try {
    await action
    useServersStore.getState().removeServer(server.id)
    if (success) showToast(success)
  } catch (err) {
    showToast(errorText(err, fallback), 'error')
  }
}

/** O menu do nome do servidor (o ServerHeaderMenu do desktop): convidar, notificações, sair ou deletar. */
export function ServerMenuSheet({ server, onClose }: { server: Server; onClose: () => void }) {
  const [panel, setPanel] = useState<Panel>('menu')
  const { isOwner, canInvite } = useServerAccess(server.id)
  const router = useRouter()
  const access = useServerSettingsAccess(server.id)
  const meId = useAuthStore((s) => s.user?.id)
  const me = useServerMembersStore((s) => s.byServer[server.id]?.find((m) => m.user_id === meId))
  const hasSettings = appServerSections(access.perms, access.isOwner).length > 0
  const canNickname = Boolean(me && meId && access.canChangeNickname(meId))
  if (panel === 'nickname' && me) {
    const name = serverDisplayName(me, me)
    return <NicknameSheet target={{ serverId: server.id, userId: me.user_id, name, ...nicknameNames(me, name), self: true }} onClose={onClose} />
  }
  if (panel === 'invite') return <InviteSheet serverId={server.id} serverName={server.name} onClose={onClose} />
  if (panel === 'leave') {
    return (
      <ConfirmSheet title={`Sair de ${server.name}`} confirmLabel="Sair do servidor" onClose={onClose} onConfirm={() => removeAfter(leaveServer(server.id), server, 'Não foi possível sair do servidor.')}>
        Você sai de <Text style={styles.strong}>{server.name}</Text> e só volta com um novo convite.
      </ConfirmSheet>
    )
  }
  if (panel === 'delete') {
    return (
      <ConfirmSheet title="Deletar servidor" confirmLabel="Deletar servidor" onClose={onClose} onConfirm={() => removeAfter(deleteServer(server.id), server, 'Falha ao deletar servidor.', 'Servidor deletado!')}>
        Tem certeza que deseja deletar o servidor <Text style={styles.strong}>{server.name}</Text>? Todos os canais e mensagens serão apagados e todos os membros serão removidos. Esta ação não pode ser desfeita.
      </ConfirmSheet>
    )
  }
  const canManageChannels = access.can(Perm.MANAGE_CHANNELS)
  const openEditor = (dialog: Parameters<ReturnType<typeof useChannelEditorStore.getState>['open']>[0]): void => {
    onClose()
    useChannelEditorStore.getState().open(dialog)
  }
  const openSettings = (): void => {
    onClose()
    router.push(`/servidor/${server.id}/configuracoes`)
  }
  const notifications = (): void => {
    onClose()
    useNotifySettingsStore.getState().openModal({ serverId: server.id, name: server.name })
  }
  return (
    <ModalSheet title={server.name} onClose={onClose}>
      <View accessibilityRole="menu" style={styles.list}>
        {canInvite ? <Item icon="person-add-outline" label="Convidar pessoas" tone="brand" onPress={() => setPanel('invite')} /> : null}
        {canManageChannels ? <Item icon="add" label="Criar canal" onPress={() => openEditor({ kind: 'create-channel', serverId: server.id })} /> : null}
        {canManageChannels ? <Item icon="folder-outline" label="Criar categoria" onPress={() => openEditor({ kind: 'create-category', serverId: server.id })} /> : null}
        {canNickname ? <Item icon="pencil-outline" label="Alterar apelido" onPress={() => setPanel('nickname')} /> : null}
        <Item icon="notifications-outline" label="Notificações do servidor" onPress={notifications} />
        {hasSettings ? <Item icon="settings-outline" label="Configurações do servidor" onPress={openSettings} /> : null}
        {isOwner ? <Item icon="trash-outline" label="Deletar servidor" tone="danger" onPress={() => setPanel('delete')} /> : <Item icon="exit-outline" label="Sair do servidor" tone="danger" onPress={() => setPanel('leave')} />}
      </View>
    </ModalSheet>
  )
}

const styles = StyleSheet.create({
  list: { borderRadius: radius.md, overflow: 'hidden', backgroundColor: colors.bgInput },
  item: { minHeight: MIN_TOUCH + 8, flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.lg },
  pressed: { backgroundColor: colors.bgAccent },
  label: { flex: 1, fontSize: fontSize.md, fontWeight: '500' },
  strong: { fontWeight: '700', color: colors.textStrong }
})
