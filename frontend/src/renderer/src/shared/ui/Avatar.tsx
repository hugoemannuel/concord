import { useRef, useState, type RefObject } from 'react'
import { API_BASE_URL } from '../lib/config'
import { useGroupHover } from '../hooks/useGroupHover'
import { useHoverActive } from '../hooks/useHoverActive'
import { useInBackground } from '../store/windowActivityStore'
import { isAnimatedMedia, profileMediaSrc, SMALL_MEDIA_MAX } from '../../features/profile/lib/profileMedia'
import { decorationBox, mediaLayers } from '../../features/profile/lib/cosmetics'
import { STATUS_META, type PresenceStatus } from '../../features/friends/lib/presenceStatus'
import { useUserLook } from '../../features/profile/store/profileStore'
import StatusIcon from './StatusIcon'

export type AvatarAnimate = 'always' | 'hover' | 'never'

export interface AvatarProps {
  /** Com o id, usa a foto/nome mais novos do profileStore (user:update). */
  userId?: string
  name: string
  avatarUrl?: string | null
  /** Lado em pixels. */
  size: number
  /**
   * GIF: 'always' anima (cartão, editor, barra de baixo); 'hover' fica parado e
   * anima com o mouse em cima dele ou de um ancestral com a classe "group"
   * (listas, chat, call); 'never' fica parado.
   */
  animate?: AvatarAnimate
  /** Moldura por cima do avatar (#482); sem ela, nada. */
  decorationUrl?: string | null
  /**
   * A linha em volta está em hover/foco: com animate 'hover', só então a
   * moldura GIF é montada (fora disso, só o quadro parado é baixado).
   */
  active?: boolean
  /** Bolinha de status no canto (sem ela, nada). */
  status?: PresenceStatus | null
  /** Cor do fundo atrás do avatar: recorta a bolinha, como no Discord. */
  cutoutColor?: string
  /** Fundo da inicial quando não há foto. */
  fallbackClassName?: string
  className?: string
  /**
   * Indica se o usuário está falando em chamada.
   * Quando presente (ou quando className contiver ring-success), desenha o
   * anel verde contornando a moldura caso ela exista.
   */
  speaking?: boolean
}

/** Bolinha de status no canto do avatar, com o recorte na cor do fundo. */
function AvatarStatus({
  status,
  size,
  cutoutColor
}: {
  status: PresenceStatus
  size: number
  cutoutColor: string
}): React.JSX.Element {
  const dot = Math.max(10, Math.round(size * 0.3))
  const border = size >= 64 ? 5 : size >= 32 ? 3 : 2
  return (
    <span
      title={STATUS_META[status].label}
      aria-label={STATUS_META[status].label}
      className="absolute flex items-center justify-center rounded-full"
      style={{ padding: border, right: -border, bottom: -border, background: cutoutColor }}
    >
      <StatusIcon status={status} size={dot} />
    </span>
  )
}

/** Anel de voz ativo: contorna a moldura quando ela existe, evitando ficar tampado. */
export function AvatarSpeakingRing({
  size,
  hasDecoration
}: {
  size: number
  hasDecoration: boolean
}): React.JSX.Element {
  const ringWidth = size >= 64 ? 'ring-4' : 'ring-2'
  const { side, offset } = decorationBox(size)
  const style = hasDecoration
    ? { width: side, height: side, left: offset, top: offset }
    : undefined

  return (
    <span
      data-speaking-ring
      className={`pointer-events-none absolute rounded-full ${ringWidth} ring-success transition-all duration-150 ${hasDecoration ? '' : 'inset-0'}`}
      style={style}
    />
  )
}

/** Moldura: 1,25× o avatar, centralizada, sem pegar clique nem mexer no layout. */
function AvatarDecoration({
  url,
  size,
  animate,
  active
}: {
  url: string
  size: number
  animate: AvatarAnimate
  active: boolean
}): React.JSX.Element | null {
  const [loadedMoving, setLoadedMoving] = useState<string | null>(null)
  const { still, moving } = mediaLayers(url, API_BASE_URL, { animate, active })
  if (!still) return null
  const { side, offset } = decorationBox(size)
  const style = { width: side, height: side, left: offset, top: offset }
  const className = 'pointer-events-none absolute max-w-none select-none'
  const hideStill = Boolean(moving && loadedMoving === moving)
  return (
    <>
      <img
        data-decoration
        loading="lazy"
        src={still}
        alt=""
        aria-hidden="true"
        draggable={false}
        decoding="async"
        style={style}
        className={`${className}${hideStill ? ' invisible' : ''}`}
      />
      {moving && (
        <img
          data-decoration
          src={moving}
          alt=""
          aria-hidden="true"
          draggable={false}
          onLoad={() => setLoadedMoving(moving)}
          style={style}
          className={className}
        />
      )}
    </>
  )
}

function sanitizeAvatarRing(
  className: string,
  speaking?: boolean
): { isSpeaking: boolean; cleanClassName: string } {
  const hasRingSuccess = /ring-success\b/.test(className)
  const isSpeaking = speaking ?? hasRingSuccess
  const cleanClassName = hasRingSuccess
    ? className
        .replace(/\bring-(?:2|4)\b/g, '')
        .replace(/\bring-success\b/g, '')
        .replace(/\s+/g, ' ')
        .trim()
    : className
  return { isSpeaking, cleanClassName }
}

/** O GIF por cima da foto parada: só existe (e só é baixado) com o mouse ou o foco na linha. */
function MovingPhoto({ src }: { src: string }): React.JSX.Element {
  const [ready, setReady] = useState(false)
  return (
    <img
      src={src}
      alt=""
      draggable={false}
      onLoad={() => setReady(true)}
      className={`absolute inset-0 h-full w-full rounded-full object-cover ${ready ? 'bg-accent' : 'invisible'}`}
    />
  )
}

interface AvatarBodyProps {
  /** A caixa do avatar: dela se acha a linha em que o mouse está. */
  box: RefObject<HTMLElement | null>
  name: string
  avatarUrl?: string | null
  animate: AvatarAnimate
  fallbackClassName: string
  size: number
}

function AvatarBody({
  box,
  name,
  avatarUrl,
  animate,
  fallbackClassName,
  size
}: AvatarBodyProps): React.JSX.Element {
  const [failedSrc, setFailedSrc] = useState<string | null>(null)
  const animated = isAnimatedMedia(avatarUrl)
  const still = profileMediaSrc(avatarUrl, API_BASE_URL, {
    animate: animate === 'always',
    small: size <= SMALL_MEDIA_MAX
  })
  const playsOnHover = animated && animate === 'hover'
  const hovering = useGroupHover(box, playsOnHover)
  const moving = playsOnHover && hovering ? profileMediaSrc(avatarUrl, API_BASE_URL) : null
  const showImage = Boolean(still && failedSrc !== still)

  if (showImage && still) {
    return (
      <>
        <img
          loading="lazy"
          src={still}
          alt=""
          draggable={false}
          onError={() => setFailedSrc(still)}
          className="h-full w-full rounded-full bg-accent object-cover"
        />
        {moving && <MovingPhoto src={moving} />}
      </>
    )
  }
  return (
    <div
      className={`flex h-full w-full items-center justify-center rounded-full font-bold text-white ${fallbackClassName}`}
      style={{ fontSize: Math.max(9, Math.round(size * 0.4)) }}
    >
      {(name || '?').charAt(0).toUpperCase()}
    </div>
  )
}

/** Avatar redondo: foto (GIF anima como no Discord) ou a inicial do nome. */
function Avatar({
  userId,
  name,
  avatarUrl,
  size,
  animate = 'hover',
  status,
  cutoutColor = 'var(--bg-floating)',
  fallbackClassName = 'bg-brand',
  className = '',
  decorationUrl,
  active = false,
  speaking
}: AvatarProps): React.JSX.Element {
  const look = useUserLook(userId, { name, avatarUrl, decorationUrl })
  const background = useInBackground()
  const effectiveAnimate: AvatarAnimate = background ? 'never' : animate
  const selfHover = useHoverActive()
  const box = useRef<HTMLDivElement>(null)
  const isActive = effectiveAnimate === 'hover' && (active || selfHover.active)
  const { isSpeaking, cleanClassName } = sanitizeAvatarRing(className, speaking)

  return (
    <div
      ref={box}
      {...(effectiveAnimate === 'hover' ? selfHover.bind : {})}
      className={`group relative shrink-0 ${cleanClassName}`}
      style={{ width: size, height: size }}
    >
      <AvatarBody
        box={box}
        name={look.name}
        avatarUrl={look.avatarUrl}
        animate={effectiveAnimate}
        fallbackClassName={fallbackClassName}
        size={size}
      />
      {look.decorationUrl && (
        <AvatarDecoration
          url={look.decorationUrl}
          size={size}
          animate={effectiveAnimate}
          active={isActive}
        />
      )}
      {isSpeaking && <AvatarSpeakingRing size={size} hasDecoration={Boolean(look.decorationUrl)} />}
      {status && <AvatarStatus status={status} size={size} cutoutColor={cutoutColor} />}
    </div>
  )
}

export default Avatar
