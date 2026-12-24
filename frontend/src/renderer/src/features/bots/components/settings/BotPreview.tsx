import { CardMemberSince } from '../../../profile/components/card/CardSampleExtras'
import ProfileCardBody from '../../../profile/components/ProfileCardBody'
import ProfileCardFrame from '../../../profile/components/ProfileCardFrame'
import { DEFAULT_BANNER } from '../../../profile/lib/profileMedia'
import { profileThemeLook, resolveProfileTheme } from '../../../profile/lib/profileTheme'
import type { Bot } from '../../api/bots'
import type { BotDraft } from '../../lib/botDraft'
import { shownImage } from '../../lib/shownImage'

const LOOK = profileThemeLook(resolveProfileTheme(null))

/** O cartão de perfil do bot como os outros vão ver, com o rascunho por cima. */
export default function BotPreview({ bot, draft }: { bot: Bot; draft: BotDraft }): React.JSX.Element {
  return (
    <ProfileCardFrame look={LOOK} className="max-w-full text-ds-sm text-normal shadow-lg">
      <ProfileCardBody
        preview
        surface={LOOK.surface}
        profile={{
          display_name: draft.name.trim() || bot.name,
          username: bot.username,
          avatar_url: shownImage(draft.avatar, bot.avatar_url),
          banner_url: shownImage(draft.banner, bot.banner_url),
          banner_color: draft.accent_color,
          bio: draft.bio,
          is_bot: true
        }}
        status="online"
        fallbackBanner={DEFAULT_BANNER}
      >
        <CardMemberSince createdAt={bot.created_at} />
      </ProfileCardBody>
    </ProfileCardFrame>
  )
}
