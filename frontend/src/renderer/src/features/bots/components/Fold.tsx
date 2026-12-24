import type { ReactNode } from 'react'
import { ChevronRightIcon } from '../../../shared/ui/icons'

/** Uma dobra: o título com a setinha e, aberta, o conteúdo. */
export default function Fold({ title, children }: { title: string; children: ReactNode }): React.JSX.Element {
  return (
    <details className="group/fold min-w-0">
      <summary className="focus-ring flex min-h-10 cursor-pointer list-none items-center gap-1.5 rounded text-ds-sm font-medium text-strong hover:underline [&::-webkit-details-marker]:hidden">
        <ChevronRightIcon
          size={16}
          className="shrink-0 text-muted transition-transform group-open/fold:rotate-90 motion-reduce:transition-none"
        />
        {title}
      </summary>
      <div className="min-w-0 pb-3 pl-5.5">{children}</div>
    </details>
  )
}
