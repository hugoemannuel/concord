import type { ReactNode } from 'react'
import Nameplate from '../../profile/components/Nameplate'
import type { ServerArt } from '../../serverprofile/api/serverProfile'
import ServerStripArt from '../../serverprofile/components/ServerStripArt'
import { formatXp, type RankArt } from '../lib/ranking'

/** Opaca em todos os temas (a `--bg-primary` é translúcida nos de estação): o nome fica legível até numa faixa clara. */
const ROW_FADE = 'var(--bg-app)'

interface ArtProps {
  /** A linha está em hover/foco: a imagem animada se mexe. */
  active: boolean
  /** No degrau do pódio não há nome à esquerda: a arte inteira, só um pouco mais escura. */
  step?: boolean
  /** A minha linha: o destaque vai por cima da faixa. */
  highlight?: boolean
}

/** Por baixo do conteúdo: quem usa precisa de `relative isolate`. */
function Layer({ step, children }: { step: boolean; children: ReactNode }): React.JSX.Element {
  return (
    <span data-rank-art aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden rounded-[inherit]">
      {children}
      {step && <span className="absolute inset-0 bg-black/55" />}
    </span>
  )
}

/** O banner (ou faixa/cor) da pessoa no rank, com degradê lateral para manter o nome e o XP legíveis. */
export function PersonArt({
  art,
  active,
  step = false,
  highlight
}: ArtProps & { art: RankArt | null | undefined }): React.JSX.Element | null {
  if (!art) return null
  if (art.kind === 'color') {
    const background = step
      ? art.color
      : `linear-gradient(90deg, ${ROW_FADE} 12%, ${art.color} 100%)`
    return (
      <Layer step={step}>
        <span className="absolute inset-0" style={{ background }} />
      </Layer>
    )
  }
  return (
    <Layer step={step}>
      <Nameplate url={art.url} active={active} fade={step ? 'transparent' : ROW_FADE} highlight={highlight} />
    </Layer>
  )
}

/** O banner do servidor no rank, como no topo da lista de canais dele (#907). */
export function ServerRankArt({ art, active, step = false }: ArtProps & { art: ServerArt | null }): React.JSX.Element | null {
  if (!art) return null
  return (
    <Layer step={step}>
      <ServerStripArt art={art} active={active} fade={step ? 'transparent' : ROW_FADE} />
    </Layer>
  )
}

/** O XP da linha; em cima de uma arte, num fundo próprio para continuar legível. */
export function RowXp({ xp, onArt }: { xp: number; onArt: boolean }): React.JSX.Element {
  const look = onArt ? 'rounded-full bg-black/60 px-2.5 py-0.5 text-white' : 'text-muted'
  return <span className={`hidden shrink-0 text-ds-xs tabular-nums sm:inline ${look}`}>{formatXp(xp)}</span>
}
