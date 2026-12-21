import { memo, useCallback, useState } from 'react'
import { createPortal } from 'react-dom'
import { hasRoleIcon } from '../lib/memberLook'
import type { Role } from '../lib/permissions'
import { roleTipPosition } from '../lib/roleTip'
import { serverIconSrc } from '../lib/serverIcon'
import { useDismissOnScroll } from '../hooks/useDismissOnScroll'

/** O nome do cargo, ao lado do ícone. Num portal: a lista e o chat rolam e cortariam. */
function RoleIconTip({
  anchor,
  name,
  onClose
}: {
  anchor: HTMLElement
  name: string
  onClose: () => void
}): React.JSX.Element {
  const [rect] = useState(() => anchor.getBoundingClientRect())
  useDismissOnScroll(onClose)
  return createPortal(
    <span
      role="tooltip"
      style={roleTipPosition(rect, { width: window.innerWidth, height: window.innerHeight })}
      className="pointer-events-none fixed z-50 max-w-64 break-words rounded-lg border border-subtle bg-floating px-2 py-1 text-ds-xs font-semibold text-strong shadow-xl"
    >
      {name}
    </span>,
    document.body
  )
}

/**
 * Ícone do cargo ao lado do nome da pessoa: a imagem ou o emoji. O nome do
 * cargo aparece ao passar o mouse, focar ou tocar, e é o que o leitor de tela lê.
 */
function RoleIcon({
  role,
  className = ''
}: {
  role: Role | undefined
  className?: string
}): React.JSX.Element | null {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  const close = useCallback(() => setAnchor(null), [])
  if (!role || !hasRoleIcon(role)) return null
  const open = (e: React.SyntheticEvent<HTMLElement>): void => setAnchor(e.currentTarget)
  return (
    <span
      role="img"
      aria-label={`Cargo: ${role.name}`}
      tabIndex={0}
      onMouseEnter={open}
      onMouseLeave={close}
      onFocus={open}
      onBlur={close}
      className={`focus-ring inline-flex size-4.5 shrink-0 cursor-default items-center justify-center rounded ${className}`}
    >
      {role.icon_url ? (
        <img
          src={serverIconSrc(role.icon_url)}
          alt=""
          width={18}
          height={18}
          loading="lazy"
          decoding="async"
          draggable={false}
          className="size-full rounded object-cover"
        />
      ) : (
        <span aria-hidden="true" className="text-ds-md leading-none">
          {role.icon_emoji}
        </span>
      )}
      {anchor && <RoleIconTip anchor={anchor} name={role.name} onClose={close} />}
    </span>
  )
}

export default memo(RoleIcon)
