import { useState } from 'react'
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native'
import { colors, MAX_CONTENT_WIDTH, spacing } from '../../../shared/theme/tokens'
import { Banner } from '../../../shared/ui/Banner'
import { Button } from '../../../shared/ui/Button'
import { IconButton } from '../../../shared/ui/IconButton'
import { KeyboardScreen } from '../../../shared/ui/KeyboardScreen'
import { useAuthStore } from '../../auth/store/authStore'
import { BotCardExtras } from '../../bots/components/card/BotCardExtras'
import { CardProfileNotice } from '../../memberProfiles/components/CardProfileNotice'
import { useCardServerProfile } from '../../memberProfiles/hooks/useCardServerProfile'
import { PersonalNotes } from '../../personalNotes/components/PersonalNotes'
import { useCardLive } from '../hooks/useCardLive'
import { useCardPresence } from '../hooks/useCardPresence'
import { useMutuals } from '../hooks/useMutuals'
import { useProfileCard } from '../hooks/useProfileCard'
import { isCommunityBot } from '../lib/profileKind'
import { noteScopeFromCard } from '../lib/noteEditor'
import { profileTabs, resolveProfileTab, type ProfileTab } from '../lib/profileTabs'
import { ProfileCard } from './card/ProfileCard'
import { LivePreview } from './live/LivePreview'
import { ProfileActions, type ProfileNavigation } from './ProfileActions'
import { MutualFriendsList, MutualServersList, ProfileTabStrip } from './ProfileMutualTabs'

interface ProfileScreenProps extends ProfileNavigation {
  userId: string
  onBack: () => void
  onOpenLink?: (url: string) => void
  onOpenProfile?: (userId: string) => void
  onOpenServer?: (serverId: string) => void
  /** Aberto de um servidor: o cartão mostra apelido, cargos e "neste servidor". */
  serverId?: string
}

/** Tela de perfil completo: cartão, abas (Sobre mim / Servidores em comum / Amigos em comum) e ações. */
export function ProfileScreen({
  userId,
  onBack,
  onOpenLink,
  onOpenProfile,
  onOpenServer,
  serverId,
  onOpenConversation,
  onCalling,
  onEditProfile
}: ProfileScreenProps) {
  const meId = useAuthStore((s) => s.user?.id)
  const isMe = Boolean(meId && meId === userId)
  const { profile, status, reload } = useProfileCard(userId)
  const presence = useCardPresence(userId)
  const mutuals = useMutuals(userId)
  const card = useCardServerProfile(userId, serverId)
  const live = useCardLive(userId, serverId)
  const [requestedTab, setRequestedTab] = useState<ProfileTab>('about')
  const tabs = profileTabs({
    isMe,
    mutualServersCount: mutuals.servers.length,
    mutualFriendsCount: mutuals.friends.length,
    mutualLoading: mutuals.loading
  })
  const activeTab = resolveProfileTab(requestedTab, tabs)

  return (
    <KeyboardScreen style={styles.screen}>
      <View style={styles.header}>
        <IconButton icon="arrow-back" label="Voltar" onPress={onBack} />
      </View>
      {profile ? (
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          {card.own ? <CardProfileNotice showingGlobal={card.showingGlobal} onToggle={card.toggle} /> : null}
          <ProfileCard
            profile={card.look(profile)}
            status={presence}
            onOpenLink={onOpenLink}
            serverId={card.cardServerId}
            voice={live.voice}
            live={
              live.stream ? <LivePreview key={live.stream.callId} userId={userId} name={profile.display_name} target={live.stream} channel={{ name: live.channelName, serverId: serverId ?? '' }} onOpenCall={onCalling} /> : undefined
            }
            noteScope={isMe ? noteScopeFromCard({ serverId, own: card.own, showingGlobal: card.showingGlobal }) : undefined}
          />
          <ProfileTabStrip tabs={tabs} active={activeTab} onSelect={setRequestedTab} />
          {activeTab === 'about' ? (
            <>
              {isCommunityBot(profile) ? <BotCardExtras botId={profile.id} serverId={serverId} /> : null}
              <PersonalNotes profile={profile} />
              <ProfileActions
                profile={profile}
                serverId={serverId}
                shownServerId={isMe ? card.cardServerId : card.shownServerId}
                ownProfileServerId={card.own ? card.shownServerId : undefined}
                onEditProfile={onEditProfile}
                onOpenConversation={onOpenConversation}
                onCalling={onCalling}
              />
            </>
          ) : activeTab === 'servers' ? (
            <MutualServersList servers={mutuals.servers} loading={mutuals.loading} onSelect={onOpenServer} />
          ) : (
            <MutualFriendsList friends={mutuals.friends} loading={mutuals.loading} onSelect={onOpenProfile} />
          )}
        </ScrollView>
      ) : status === 'error' ? (
        <View style={styles.center}>
          <Banner message="Não foi possível abrir esse perfil." />
          <Button title="Tentar de novo" variant="secondary" onPress={reload} />
        </View>
      ) : (
        <View style={styles.center}>
          <ActivityIndicator testID="profile-loading" color={colors.brand} />
        </View>
      )}
    </KeyboardScreen>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bgPrimary },
  header: { paddingHorizontal: spacing.sm },
  scroll: { width: '100%', maxWidth: MAX_CONTENT_WIDTH, alignSelf: 'center', padding: spacing.lg, gap: spacing.lg },
  center: { flex: 1, justifyContent: 'center', gap: spacing.lg, padding: spacing.xl }
})
