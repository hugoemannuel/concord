import { useEffect } from 'react'
import BadgeRow from '../../levels/components/BadgeRow'
import { useBadgeStore } from '../../levels/store/badgeStore'

/**
 * Insígnias no mini-perfil do pódio: dispara a busca em segundo plano e só
 * monta a fileira quando há badges carregadas (sem piscar skeleton em quem não tem).
 */
export default function PodiumBadges({
  userId,
  name,
  avatarUrl
}: {
  userId: string
  name: string
  avatarUrl: string | null
}): React.JSX.Element | null {
  const hasBadges = useBadgeStore((s) => (s.byUser[userId]?.badges.length ?? 0) > 0)
  const ensureBadges = useBadgeStore((s) => s.ensureBadges)

  useEffect(() => {
    if (userId) void ensureBadges(userId)
  }, [userId, ensureBadges])

  if (!userId || !hasBadges) return null
  return (
    <div className="pointer-events-auto relative z-20 min-w-0">
      <BadgeRow userId={userId} name={name} avatarUrl={avatarUrl} max={5} />
    </div>
  )
}
