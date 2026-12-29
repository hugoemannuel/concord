import { ProfileCard } from '../../../profile/components/card/ProfileCard'
import type { Bot } from '../../api/bots'
import type { BotText } from '../../lib/botText'

/** O cartão de perfil do bot como os outros vão ver, com o rascunho por cima. */
export function BotPreview({ bot, draft }: { bot: Bot; draft: BotText }) {
  return (
    <ProfileCard
      preview
      status="online"
      profile={{
        id: bot.id,
        username: bot.username,
        display_name: draft.name.trim() || bot.name,
        avatar_url: bot.avatar_url,
        banner_url: bot.banner_url,
        banner_color: draft.accent_color,
        bio: draft.bio,
        is_bot: true,
        created_at: bot.created_at
      }}
    />
  )
}
