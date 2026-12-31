import { useCallback, useId, useState } from 'react'
import router from '../../../app/router'
import { API_BASE_URL } from '../../../shared/lib/config'
import { useInBackground } from '../../../shared/store/windowActivityStore'
import Modal from '../../../shared/ui/Modal'
import { TabBar } from '../../../shared/ui/TabBar'
import { MAESTRO_USER_ID } from '../../music/lib/music'
import maestroBanner from '../../../assets/maestro-banner.gif'
import LevelBadge from '../../levels/components/LevelBadge'
import BadgeRow from '../../levels/components/BadgeRow'
import { shownServerId } from '../../memberProfiles/hooks/useCardMemberProfile'
import CardMemberProfileNotice from '../../memberProfiles/components/CardMemberProfileNotice'
import ProfileScope from '../../memberProfiles/components/ProfileScope'
import { useProfileViewModel } from '../hooks/useProfileViewModel'
import { profileMediaSrc } from '../lib/profileMedia'
import {
  profileModalTabs,
  resolveProfileModalTab,
  type ProfileModalTab
} from '../lib/profileModalTabs'
import { useProfileModalStore, type ProfileModalTarget } from '../store/profileModalStore'
import ProfileCardFrame from './ProfileCardFrame'
import CardAvatar from './card/CardAvatar'
import CardBanner from './card/CardBanner'
import CardFooter from './card/CardFooter'
import CardNames from './card/CardNames'
import CardNote from './card/CardNote'
import LiveExtras from './card/LiveExtras'
import ProfileModalAboutTab from './modal/ProfileModalAboutTab'
import { MutualFriendsTab, MutualServersTab } from './modal/ProfileModalMutualTabs'

export function modalBannerFor(
  bannerUrl: string | null | undefined,
  isBot: boolean,
  userId: string,
  animate: boolean
): string | null {
  const own = profileMediaSrc(bannerUrl, API_BASE_URL, { animate })
  if (own) return own
  return isBot && userId === MAESTRO_USER_ID ? maestroBanner : null
}

type ModalModel = ReturnType<typeof useProfileViewModel>

function ProfileModalSidebar({
  target,
  model,
  bannerSrc,
  close
}: {
  target: ProfileModalTarget
  model: ModalModel
  bannerSrc: string | null
  close: () => void
}): React.JSX.Element {
  const { view, look, memberProfile, stream, joinableActivity, channels } = model
  return (
    <aside className="flex w-full shrink-0 flex-col border-b border-subtle md:w-[320px] md:overflow-y-auto md:border-b-0 md:border-r">
      <CardBanner
        src={bannerSrc}
        color={view.card.banner_color}
        fallback={view.fallbackBanner}
        loading={view.profileLoading}
        surface={look.surface}
      />
      <div className="px-4 pb-4">
        <div className="pointer-events-none relative -mt-[46px] flex items-start justify-between">
          <div className="flex min-w-0 items-start gap-2">
            <CardAvatar
              userId={target.userId}
              name={view.card.nickname || view.card.display_name}
              avatarUrl={view.card.avatar_url}
              decorationUrl={view.card.avatar_decoration_url}
              status={view.status}
              surface={look.surface}
              fallbackClassName={view.role.avatar}
              onEditProfile={view.isMe ? model.editProfile : undefined}
            />
            <CardNote
              note={view.card.status_text?.trim()}
              music={view.card.note_music}
              onAdd={view.isMe ? model.editProfile : undefined}
              quickNote={model.quickNote}
            />
          </div>
          {!view.isBot && (
            <div className="pointer-events-auto mt-[52px] shrink-0">
              <LevelBadge
                userId={target.userId}
                size="md"
                onClick={() => model.replayLevelUp(target.userId, view.card.display_name)}
              />
            </div>
          )}
        </div>

        <CardNames
          profile={view.card}
          you={view.isMe}
          badges={
            <BadgeRow
              userId={target.userId}
              name={view.card.display_name}
              avatarUrl={view.card.avatar_url}
              onOpen={close}
            />
          }
        />
        <CardMemberProfileNotice card={memberProfile} />
        <LiveExtras
          target={target}
          stream={stream}
          joinableActivity={joinableActivity}
          name={view.actionName}
          channels={channels}
          close={close}
        />
        <CardFooter
          view={view}
          userId={target.userId}
          serverId={shownServerId(memberProfile)}
          close={close}
          onEditProfile={model.editProfile}
          onEditNickname={model.editNickname}
        />
      </div>
    </aside>
  )
}

function ProfileModalTabPanel({
  activeTab,
  userId,
  model,
  onSelectServer,
  onSelectFriend
}: {
  activeTab: ProfileModalTab
  userId: string
  model: ModalModel
  onSelectServer: (serverId: string) => void
  onSelectFriend: (friend: { id: string; display_name?: string; username?: string }) => void
}): React.JSX.Element {
  if (activeTab === 'servers') {
    return (
      <MutualServersTab
        servers={model.view.info.mutualServers}
        loading={model.view.info.mutualLoading}
        onSelect={onSelectServer}
      />
    )
  }
  if (activeTab === 'friends') {
    return (
      <MutualFriendsTab
        friends={model.view.info.mutualFriends}
        loading={model.view.info.mutualLoading}
        onSelect={onSelectFriend}
      />
    )
  }
  return (
    <ProfileModalAboutTab
      userId={userId}
      view={model.view}
      live={model.live}
      look={{ background: model.theme.background_colors, ink: model.look.ink }}
      friend={model.relationship === 'friend'}
    />
  )
}

export function ProfileModalContent({
  target,
  close,
  titleId
}: {
  target: ProfileModalTarget
  close: () => void
  titleId: string
}): React.JSX.Element {
  const openModal = useProfileModalStore((s) => s.open)
  const [requestedTab, setRequestedTab] = useState<ProfileModalTab>(target.initialTab ?? 'about')
  const panelId = useId()
  const tabPrefix = useId()
  const tabId = useCallback((id: string) => `${tabPrefix}-${id}`, [tabPrefix])
  const background = useInBackground()
  const model = useProfileViewModel(target, close)
  const { view, theme, look, memberProfile } = model

  const tabs = profileModalTabs({
    isMe: view.isMe,
    mutualServersCount: view.info.mutualServers.length,
    mutualFriendsCount: view.info.mutualFriends.length,
    mutualLoading: view.info.mutualLoading
  })
  const activeTab = resolveProfileModalTab(requestedTab, tabs)
  const bannerSrc = modalBannerFor(view.card.banner_url, view.isBot, target.userId, !background)

  const openServer = (serverId: string): void => {
    close()
    void router.navigate(`/servers/${serverId}`)
  }

  const openFriend = (friend: { id: string; display_name?: string; username?: string }): void => {
    openModal({
      userId: friend.id,
      name: friend.display_name || friend.username || '',
      username: friend.username,
      initialTab: 'about'
    })
  }

  return (
    <ProfileScope serverId={memberProfile.scopeId}>
      <ProfileCardFrame
        look={look}
        effect={theme.effect}
        className="flex h-full min-h-0 flex-1 flex-col text-ds-sm text-normal md:max-h-[82vh] md:min-h-[520px] md:flex-row"
      >
        <h2 id={titleId} className="sr-only">
          Perfil de {view.shownName}
        </h2>

        <ProfileModalSidebar target={target} model={model} bannerSrc={bannerSrc} close={close} />

        <section className="flex min-h-0 min-w-0 flex-1 flex-col">
          <div className="pr-14">
            <TabBar
              tabs={tabs}
              active={activeTab}
              onSelect={(id) => setRequestedTab(id as ProfileModalTab)}
              panelId={panelId}
              tabId={tabId}
              label={`Seções do perfil de ${view.shownName}`}
            />
          </div>
          <div
            id={panelId}
            role="tabpanel"
            aria-labelledby={tabId(activeTab)}
            className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4"
          >
            <ProfileModalTabPanel
              activeTab={activeTab}
              userId={target.userId}
              model={model}
              onSelectServer={openServer}
              onSelectFriend={openFriend}
            />
          </div>
        </section>
      </ProfileCardFrame>
    </ProfileScope>
  )
}

/** Tela de perfil completo (modal expandido com cartão + abas Sobre mim / Servidores / Amigos em comum). */
export default function UserProfileModal(): React.JSX.Element {
  const target = useProfileModalStore((s) => s.target)
  const close = useProfileModalStore((s) => s.close)
  const titleId = useId()
  return (
    <Modal open={Boolean(target)} onClose={close} xl bare labelledBy={titleId}>
      {target && (
        <ProfileModalContent
          key={`${target.userId}:${target.initialTab ?? 'about'}`}
          target={target}
          close={close}
          titleId={titleId}
        />
      )}
    </Modal>
  )
}
