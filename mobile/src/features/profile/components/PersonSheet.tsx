import { useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { spacing } from '../../../shared/theme/tokens'
import { MenuItem, MenuList } from '../../../shared/ui/MenuItem'
import { ModalSheet } from '../../../shared/ui/ModalSheet'
import { NotifyUserMenuItem } from '../../announcements/components/notify/NotifyUserMenuItem'
import { NotifyUserSheet } from '../../announcements/components/notify/NotifyUserSheet'
import { useFriendsStore } from '../../friends/store/friendsStore'
import { friendName } from '../../personalNotes/lib/friendNames'
import { friendNicknames } from '../../personalNotes/store/friendNicknameStore'
import { ReportSheet } from '../../reports/components/ReportSheet'
import type { FriendRelation } from '../lib/relationship'
import type { ProfileData } from '../lib/profileTypes'
import { FriendConfirmSheet, toastIfFailed, type FriendConfirmKind } from './FriendConfirmSheet'
import { PersonServerSection, type ServerPanel } from './PersonServerSection'
import { ServerPanelSheet } from './ServerPanelSheet'

interface PersonSheetProps {
  profile: ProfileData
  serverId?: string
  relation: FriendRelation
  /** Sem ela (não dá para abrir conversa com a pessoa), o menu não oferece "Ligar". */
  onCall?: () => void
  onClose: () => void
}

type Panel = { kind: 'menu' } | { kind: FriendConfirmKind } | { kind: 'server'; panel: ServerPanel } | { kind: 'report' } | { kind: 'notify' }

/** O "Mais" do perfil de alguém (o menu de contexto do desktop): ligar, amizade, bloqueio, denúncia, aviso do time e, num servidor, moderação. */
export function PersonSheet({ profile, serverId, relation, onCall, onClose }: PersonSheetProps) {
  const [panel, setPanel] = useState<Panel>({ kind: 'menu' })
  if (panel.kind === 'server') return <ServerPanelSheet panel={panel.panel} onClose={onClose} />
  if (panel.kind === 'report') {
    return (
      <ReportSheet
        target={{
          kind: 'profile',
          userId: profile.id,
          displayName: profile.display_name,
          username: profile.username,
          avatarUrl: profile.avatar_url,
          serverId
        }}
        onClose={onClose}
      />
    )
  }
  // Num servidor o menu traz a moderação de lá: vale o nome de sempre.
  const name = serverId ? profile.display_name : friendName(profile, friendNicknames())
  if (panel.kind === 'notify') {
    return <NotifyUserSheet target={{ userId: profile.id, name, username: profile.username, avatarUrl: profile.avatar_url }} onClose={onClose} />
  }
  if (panel.kind !== 'menu') return <FriendConfirmSheet kind={panel.kind} profile={profile} onClose={onClose} />
  const blocked = relation === 'blocked'
  const closeThen = (action: () => void) => () => {
    onClose()
    action()
  }
  const unblock = (): void => void useFriendsStore.getState().unblock(profile.id).then(toastIfFailed)
  return (
    <ModalSheet title={name} onClose={onClose}>
      <View style={styles.body}>
        <MenuList label={`Opções de ${name}`}>
          {blocked ? (
            <MenuItem icon="lock-open-outline" label="Desbloquear" onPress={closeThen(unblock)} />
          ) : (
            <>
              {profile.is_bot || !onCall ? null : <MenuItem icon="call-outline" label="Ligar" onPress={closeThen(onCall)} />}
              {relation === 'friend' ? <MenuItem icon="person-remove-outline" label="Remover amigo" tone="danger" onPress={() => setPanel({ kind: 'remove' })} /> : null}
              <MenuItem icon="ban-outline" label="Bloquear" tone="danger" onPress={() => setPanel({ kind: 'block' })} />
            </>
          )}
          <NotifyUserMenuItem userId={profile.id} isBot={profile.is_bot} onPress={() => setPanel({ kind: 'notify' })} />
          <MenuItem icon="flag-outline" label="Denunciar perfil" tone="danger" onPress={() => setPanel({ kind: 'report' })} />
        </MenuList>
        {serverId ? <PersonServerSection serverId={serverId} profile={profile} onAsk={(p) => setPanel({ kind: 'server', panel: p })} onDone={onClose} /> : null}
      </View>
    </ModalSheet>
  )
}

const styles = StyleSheet.create({ body: { gap: spacing.lg } })
