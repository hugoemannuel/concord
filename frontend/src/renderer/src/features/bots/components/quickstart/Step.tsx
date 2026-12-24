import type { ReactNode } from 'react'

/** Um passo numerado do começo rápido. */
export default function Step({
  n,
  title,
  children
}: {
  n: number
  title: string
  children: ReactNode
}): React.JSX.Element {
  return (
    <li className="flex gap-3">
      <span
        aria-hidden="true"
        className="flex size-6 shrink-0 items-center justify-center rounded-full bg-brand text-ds-xs font-semibold text-white"
      >
        {n}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <p className="text-ds-sm font-medium text-strong">{title}</p>
        {children}
      </div>
    </li>
  )
}
