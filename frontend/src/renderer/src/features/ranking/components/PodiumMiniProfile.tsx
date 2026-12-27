import type { CSSProperties } from 'react'
import { API_BASE_URL } from '../../../shared/lib/config'
import { useInBackground } from '../../../shared/store/windowActivityStore'
import { CrownIcon } from '../../../shared/ui/icons'
import ProfileCardFrame from '../../profile/components/ProfileCardFrame'
import { prefersReducedMotion } from '../../profile/lib/cosmetics'
import { profileMediaSrc } from '../../profile/lib/profileMedia'
import { profileThemeLook, resolveProfileTheme } from '../../profile/lib/profileTheme'
import { usePodiumProfile } from '../hooks/useRankPlate'
import {
  formatXp,
  podiumFallbackBanner,
  positionLabel,
  type PodiumSlot
} from '../lib/ranking'
import LevelChip from './LevelChip'
import { PersonAvatar, PersonName, PersonTarget, personDisplayName } from './PersonIdentity'
import PodiumBadges from './PodiumBadges'

const MEDAL_STYLE: Record<PodiumSlot['place'], CSSProperties> = {
  1: { backgroundImage: 'linear-gradient(135deg, #facc15, #ca8a04)', color: '#0b0b0f' },
  2: { backgroundImage: 'linear-gradient(135deg, #e2e8f0, #94a3b8)', color: '#0b0b0f' },
  3: { backgroundImage: 'linear-gradient(135deg, #d97706, #92400e)', color: '#ffffff' }
}

function PodiumMedal({ place }: { place: PodiumSlot['place'] }): React.JSX.Element {
  return (
    <span
      className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-ds-xs font-bold shadow-lg"
      style={MEDAL_STYLE[place]}
    >
      {place === 1 && <CrownIcon size={12} />}
      {positionLabel(place)}
    </span>
  )
}

function PodiumBanner({
  src,
  color,
  fallback,
  place
}: {
  src: string | null
  color: string | null
  fallback: string
  place: PodiumSlot['place']
}): React.JSX.Element {
  const height = place === 1 ? 'h-24' : 'h-20'
  const style = src ? undefined : color ? { background: color } : { backgroundImage: fallback }
  return (
    <div className={`relative w-full overflow-hidden ${height}`} style={style}>
      {src && <img src={src} alt="" draggable={false} decoding="async" className="size-full object-cover" />}
      <div className="absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-black/20" />
      <div className="absolute right-2.5 top-2.5 z-10">
        <PodiumMedal place={place} />
      </div>
    </div>
  )
}

function PodiumNote({ note }: { note: string }): React.JSX.Element | null {
  if (!note) return null
  return (
    <div className="relative mt-7 min-w-0">
      <span
        aria-hidden="true"
        className="absolute -left-2 top-1.5 size-2.5 rounded-full border border-subtle bg-primary"
      />
      <span
        aria-hidden="true"
        className="absolute -left-3.5 top-0 size-1.5 rounded-full border border-subtle bg-primary"
      />
      <p className="max-w-32 truncate rounded-xl border border-subtle bg-primary px-2.5 py-1 text-ds-xs font-medium text-normal shadow-lg">
        {note}
      </p>
    </div>
  )
}

function podiumCardRing(isMe: boolean, place: PodiumSlot['place'], border: string): string {
  if (isMe) return 'ring-1 ring-brand'
  if (place === 1 && border === 'none') return 'ring-1 ring-warning/60'
  return ''
}

/** Mini-perfil de um dos 3 primeiros colocados no pódio. */
export default function PodiumMiniProfile({
  slot,
  isMe,
  active
}: {
  slot: PodiumSlot
  isMe: boolean
  active: boolean
}): React.JSX.Element {
  const { entry, place } = slot
  const inBackground = useInBackground()
  const view = usePodiumProfile(entry, isMe)
  const theme = resolveProfileTheme(view.profileTheme)
  const look = profileThemeLook(theme)
  const bannerSrc = profileMediaSrc(view.bannerUrl, API_BASE_URL, {
    animate: active && !inBackground && !prefersReducedMotion()
  })
  const fallback = entry.hidden ? 'none' : podiumFallbackBanner(entry.level)
  const ring = podiumCardRing(isMe, place, theme.border)

  return (
    <ProfileCardFrame
      look={look}
      effect={theme.effect}
      className={`group/card w-full overflow-hidden rounded-t-xl rounded-b-md text-ds-sm text-normal shadow-xl transition-transform duration-200 hover:-translate-y-0.5 motion-reduce:transition-none motion-reduce:hover:translate-y-0 ${ring}`}
    >
      <PersonTarget
        entry={entry}
        overlay
        label={`${personDisplayName(entry)}, ${place}º lugar`}
        className="absolute inset-0 z-10 rounded-[inherit] focus-ring-inset"
      />

      <div className="pointer-events-none relative">
        <PodiumBanner
          src={bannerSrc}
          color={entry.hidden ? 'var(--bg-accent)' : view.bannerColor}
          fallback={fallback}
          place={place}
        />

        <div className="px-3.5 pb-3">
          <div className="relative -mt-9 flex items-start justify-between gap-1.5">
            <div className="flex min-w-0 items-start gap-2">
              <div
                className="pt-ink-keep relative shrink-0 rounded-full p-1"
                style={{ background: look.surface }}
              >
                <PersonAvatar
                  entry={entry}
                  size={place === 1 ? 68 : 60}
                  status={view.status}
                  cutoutColor={look.surface}
                  active={active}
                />
              </div>
              <PodiumNote note={view.note} />
            </div>
            <div className="mt-11 shrink-0">
              <LevelChip level={entry.level} />
            </div>
          </div>

          <div className="mt-2 flex min-w-0 items-baseline gap-1.5">
            <span className="min-w-0 truncate text-ds-md font-bold text-strong">
              <PersonName entry={entry} />
            </span>
            {isMe && !entry.hidden && (
              <span className="shrink-0 text-ds-xs font-medium text-muted">(você)</span>
            )}
          </div>

          {!entry.hidden && (
            <div className="mt-1 flex min-w-0 flex-wrap items-center gap-1.5">
              {view.username && (
                <span className="min-w-0 truncate text-ds-xs font-medium text-secondary">
                  {view.username}
                </span>
              )}
              <PodiumBadges
                userId={entry.user_id}
                name={view.displayName}
                avatarUrl={view.avatarUrl}
              />
            </div>
          )}

          <div className="mt-2 flex items-center justify-between gap-2 border-t border-subtle pt-2">
            <span className="min-w-0 flex-1 truncate text-ds-xs text-secondary">{view.bio}</span>
            <span className="shrink-0 rounded-full bg-black/50 px-2.5 py-0.5 text-ds-xs font-semibold tabular-nums text-white">
              {formatXp(entry.xp)}
            </span>
          </div>
        </div>
      </div>
    </ProfileCardFrame>
  )
}
