import type { ChangelogRelease } from '../api/changelog'
import { whatsNewSince, type WhatsNewGroup } from './whatsNew'

/**
 * A versão da Salinha que este APK é: a mais nova publicada até a hora em que ele foi montado. O APK tem numeração
 * própria (versionCode), então a data é o que liga um ao outro. null: sem data ou nada publicado até ali.
 */
export function releaseOfBuild(releases: ChangelogRelease[], builtAt: string | null): string | null {
  const built = Date.parse(builtAt ?? '')
  return releases.find((r) => Date.parse(r.released_at) <= built)?.version ?? null
}

/** O que mostrar ao abrir: as novidades de depois da última vista ou nada (ADR 0066). */
export type GateView =
  | { kind: 'whatsNew'; current: string; groups: WhatsNewGroup[] }
  /** current: versão a gravar como vista (null enquanto não se sabe). */
  | { kind: 'none'; current: string | null }

export function gateView(releases: ChangelogRelease[], current: string | null, seen: string | null): GateView {
  const groups = whatsNewSince(releases, seen, current)
  return current && groups.length > 0 ? { kind: 'whatsNew', current, groups } : { kind: 'none', current }
}

/**
 * Sem janela para mostrar, a versão atual passa a ser a vista (primeira vez no
 * aparelho ou versão sem destaques): a próxima só traz o que vier depois.
 */
export function seenToWrite(view: GateView, seen: string | null): string | null {
  if (view.kind !== 'none' || !view.current || view.current === seen) return null
  return view.current
}
