import type { ReactNode } from 'react'
import { type DevPage, devPageUrl } from '../lib/devLinks'

/** Link para uma página da documentação, no navegador. */
export default function DevDocsLink({ page, children }: { page: DevPage; children: ReactNode }): React.JSX.Element {
  return (
    <a
      href={devPageUrl(page)}
      target="_blank"
      rel="noopener noreferrer"
      className="focus-ring inline-flex min-h-10 items-center self-start rounded text-ds-sm text-link hover:underline"
    >
      {children}
    </a>
  )
}
