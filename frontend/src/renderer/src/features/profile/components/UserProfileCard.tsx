import { useProfileCardStore, type ProfileCardTarget } from '../store/profileCardStore'
import { useProfileModalStore } from '../store/profileModalStore'
import { cardPlacementStyle } from '../lib/profileCard'
import type { ProfileModalTab } from '../lib/profileModalTabs'
import LevelBadge from '../../levels/components/LevelBadge'
import BadgeRow from '../../levels/components/BadgeRow'
import ProfileCardBody from './ProfileCardBody'
import ProfileCardFrame from './ProfileCardFrame'
import CardFooter from './card/CardFooter'
import CardInfo from './card/CardInfo'
import CardScroll from './card/CardScroll'
import LiveExtras from './card/LiveExtras'
import { useProfileCardPlacement } from '../hooks/useProfileCardPlacement'
import { useProfileViewModel } from '../hooks/useProfileViewModel'
import { shownServerId } from '../../memberProfiles/hooks/useCardMemberProfile'
import CardMemberProfileNotice from '../../memberProfiles/components/CardMemberProfileNotice'
import ProfileScope from '../../memberProfiles/components/ProfileScope'
import PersonalNotes from '../../personalNotes/components/PersonalNotes'

function ProfileCardContent({ target }: { target: ProfileCardTarget }): React.JSX.Element {
  const close = useProfileCardStore((s) => s.close)
  const openModal = useProfileModalStore((s) => s.open)
  const {
    me,
    profile,
    mutual,
    channels,
    relationship,
    badgesLoaded,
    joinableActivity,
    profileSettled,
    mutualSettled,
    memberProfile,
    live,
    stream,
    view,
    theme,
    look,
    quickNote,
    replayLevelUp,
    editProfile,
    editNickname
  } = useProfileViewModel(target, close)

  // O perfil, os badges e o que temos em comum chegam depois e mudam a altura.
  const { ref, pos } = useProfileCardPlacement(target, close, [
    profile,
    me,
    mutual,
    badgesLoaded,
    profileSettled,
    mutualSettled,
    stream?.kind,
    stream?.callId,
    live,
    joinableActivity,
    relationship,
    memberProfile.showingGlobal
  ])

  const openFullProfile = (initialTab: ProfileModalTab = 'about'): void => {
    openModal({
      userId: target.userId,
      name: view.card.display_name,
      username: view.card.username,
      relationship: view.link,
      initialTab
    })
  }

  return (
    <ProfileScope serverId={memberProfile.scopeId}>
      <ProfileCardFrame
        ref={ref}
        look={look}
        effect={theme.effect}
        role="dialog"
        aria-label={`Perfil de ${view.shownName}`}
        style={cardPlacementStyle(pos)}
        className="z-[60] text-ds-sm text-normal shadow-2xl"
      >
        <CardScroll fixed={view.isMe}>
          <ProfileCardBody
            profile={view.card}
            surface={look.surface}
            status={view.status}
            isMe={view.isMe}
            fallbackBanner={view.fallbackBanner}
            avatarFallbackClassName={view.role.avatar}
            badge={
              !view.isBot && (
                <LevelBadge
                  userId={target.userId}
                  size="md"
                  onClick={() => replayLevelUp(target.userId, view.card.display_name)}
                />
              )
            }
            badges={
              <BadgeRow
                userId={target.userId}
                name={view.card.display_name}
                avatarUrl={view.card.avatar_url}
                onOpen={close}
              />
            }
            onEditProfile={view.isMe ? editProfile : undefined}
            quickNote={quickNote}
            onOpenProfile={() => openFullProfile('about')}
            loading={view.profileLoading}
          >
            <CardMemberProfileNotice card={memberProfile} />
            <LiveExtras
              target={target}
              stream={stream}
              joinableActivity={joinableActivity}
              name={view.actionName}
              channels={channels}
              close={close}
            />
            <CardInfo
              info={view.info}
              live={live}
              look={{ background: theme.background_colors, ink: look.ink }}
              inServer={view.inServer}
              isServerOwner={view.isServerOwner}
              memberRoles={view.memberRoles}
              onOpenMutual={(tab) => openFullProfile(tab)}
            />
            <PersonalNotes
              key={target.userId}
              userId={target.userId}
              friend={relationship === 'friend'}
              hidden={!view.annotatable}
            />
            <CardFooter
              view={view}
              userId={target.userId}
              serverId={shownServerId(memberProfile)}
              close={close}
              onEditProfile={editProfile}
              onEditNickname={editNickname}
            />
          </ProfileCardBody>
        </CardScroll>
      </ProfileCardFrame>
    </ProfileScope>
  )
}

/**
 * Perfil da pessoa, como no Discord: abre ao clicar nela na lista de membros,
 * no canal de voz ou (o próprio) na barra de baixo. Mostra banner, nota, Sobre
 * mim, links, cargo, nível e se está em call. Clicar no avatar, nome ou nas
 * seções em comum abre a tela completa de perfil.
 */
function UserProfileCard(): React.JSX.Element | null {
  const target = useProfileCardStore((s) => s.target)
  return target ? <ProfileCardContent target={target} /> : null
}

export default UserProfileCard
