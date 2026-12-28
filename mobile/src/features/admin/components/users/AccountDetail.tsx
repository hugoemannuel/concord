import { useRouter } from 'expo-router'
import { StyleSheet, Text, View } from 'react-native'
import { copyText } from '../../../../shared/lib/copyText'
import { colors, fontSize, spacing } from '../../../../shared/theme/tokens'
import { Avatar } from '../../../../shared/ui/Avatar'
import { IconButton } from '../../../../shared/ui/IconButton'
import { useAuthStore } from '../../../auth/store/authStore'
import { DetailRow, LinkRow, Section } from '../../../team/components/kit/Blocks'
import { LoadPane, Notice } from '../../../team/components/kit/LoadPane'
import { ScrollPane } from '../../../team/components/kit/ScrollPane'
import { serverRoute } from '../../../team/lib/teamArea'
import type { UserDetail, UserRow } from '../../api/admin'
import { useUserDetail } from '../../hooks/useUsers'
import { badgeLabel, deviceText, emailStatus, moreServers, personName, situation } from '../../lib/accounts'
import { dateLabel } from '../../lib/format'
import type { UserActionKind } from '../../lib/userActions'
import { profileTextEntries } from '../../lib/userModeration'
import { useAccountChangesStore } from '../../store/accountChangesStore'
import { UserActions } from './UserActions'

const yesNo = (v: boolean): string => (v ? 'Sim' : 'Não')

function Heading({ user }: { user: UserDetail }) {
  return (
    <View style={styles.row}>
      <Avatar name={personName(user)} uri={user.avatar_url} size={56} />
      <View style={styles.texts}>
        <Text accessibilityRole="header" style={styles.name}>
          {personName(user)}
        </Text>
        <Text style={styles.muted}>@{user.username}</Text>
      </View>
    </View>
  )
}

/** Os campos da conta (o único lugar do painel com o e-mail). */
function Fields({ user }: { user: UserDetail }) {
  return (
    <>
      <View style={styles.row}>
        <View style={styles.texts}>
          <DetailRow label="Id">{user.id}</DetailRow>
        </View>
        <IconButton icon="copy-outline" label="Copiar id" onPress={() => void copyText(user.id, 'Copiado.')} />
      </View>
      <DetailRow label="E-mail">{`${user.email || 'sem e-mail'} (${emailStatus(user)})`}</DetailRow>
      <DetailRow label="Criada em">{dateLabel(user.created_at)}</DetailRow>
      <DetailRow label="Situação">{situation(user)}</DetailRow>
      <DetailRow label="Online agora">{yesNo(user.online)}</DetailRow>
      <DetailRow label="Do time">{yesNo(user.team)}</DetailRow>
      <DetailRow label="Fundador">{yesNo(user.founder)}</DetailRow>
      <DetailRow label="Último acesso">{deviceText(user.last_device, new Date())}</DetailRow>
      <DetailRow label="Badges">{user.badges?.length ? user.badges.map(badgeLabel).join(', ') : 'Nenhuma'}</DetailRow>
      {profileTextEntries(user.profile).map((entry) => (
        <DetailRow key={entry.label} label={entry.label}>
          {entry.value}
        </DetailRow>
      ))}
    </>
  )
}

function Servers({ user }: { user: UserDetail }) {
  const router = useRouter()
  const more = moreServers(user)
  return (
    <Section title="Servidores">
      {user.servers?.length ? null : <Notice>Nenhum</Notice>}
      {user.servers?.map((s) => (
        <LinkRow key={s.id} title={s.name} detail={s.owner ? 'dono' : undefined} onPress={() => router.push(serverRoute(s.id))} />
      ))}
      {more ? <Notice>{more}</Notice> : null}
    </Section>
  )
}

/** O detalhe de uma conta, com as ações do time. Depois de uma ação ou edição, busca de novo e avisa a lista que está embaixo. */
export function AccountDetail({ id }: { id: string }) {
  const myId = useAuthStore((s) => s.user?.id ?? null)
  const { state, busy, reload } = useUserDetail(id)
  const done = (kind: UserActionKind): void => {
    reload()
    useAccountChangesStore.getState().report(id, kind)
  }
  const editDone = (patch: Partial<UserRow>): void => {
    reload()
    useAccountChangesStore.getState().reportEdit(id, patch)
  }
  return (
    <ScrollPane busy={busy} onReload={reload}>
      <LoadPane state={state} onRetry={reload} notFound="Conta não encontrada.">
        {(user) => (
          <>
            <Heading user={user} />
            <Fields user={user} />
            <UserActions user={user} myId={myId} busy={busy} onDone={done} onEditDone={editDone} />
            <Servers user={user} />
          </>
        )}
      </LoadPane>
    </ScrollPane>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  texts: { flex: 1, minWidth: 0 },
  name: { color: colors.textStrong, fontSize: fontSize.lg, fontWeight: '700' },
  muted: { color: colors.textMuted, fontSize: fontSize.sm }
})
