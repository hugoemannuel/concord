import { MAESTRO_USER_ID } from '../../../music/lib/music'
import { ProfileActivities } from '../../../activity/components/ProfileActivities'
import PersonalNotes from '../../../personalNotes/components/PersonalNotes'
import { ProfileBioSkeleton } from '../../../../shared/ui/skeleton/layouts'
import type { ProfileCardView } from '../../lib/profileCardView'
import type { ProfileThemeLook } from '../../lib/profileTheme'
import CardInfo from '../card/CardInfo'
import { CardBio, CardLinks, MaestroHowto } from '../card/CardSections'

interface ProfileModalAboutTabProps {
  userId: string
  view: ProfileCardView
  live: boolean
  look: { background: string[]; ink: ProfileThemeLook['ink'] }
  friend: boolean
}

/** Aba "Sobre mim" da tela de perfil completo: atividades, bio, links, infos e notas. */
export default function ProfileModalAboutTab({
  userId,
  view,
  live,
  look,
  friend
}: ProfileModalAboutTabProps): React.JSX.Element {
  const bio = view.card.bio?.trim()
  return (
    <div className="flex flex-col gap-1">
      <ProfileActivities userId={userId} />
      {view.profileLoading && !bio && <ProfileBioSkeleton />}
      <CardBio bio={bio} />
      {view.card.is_bot && view.card.id === MAESTRO_USER_ID && <MaestroHowto />}
      <CardLinks links={view.card.links ?? []} />
      <CardInfo
        info={view.info}
        live={live}
        look={look}
        inServer={view.inServer}
        isServerOwner={view.isServerOwner}
        memberRoles={view.memberRoles}
        hideMutuals
      />
      <PersonalNotes key={userId} userId={userId} friend={friend} hidden={!view.annotatable} />
    </div>
  )
}
