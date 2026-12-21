import { API_BASE_URL } from '../../../shared/lib/config'
import type { ServerArt } from '../api/serverProfile'
import { useBannerMotion } from '../hooks/useBannerMotion'
import { useServerProfile } from '../hooks/useServerProfile'
import { artBackground, resolveArt } from '../lib/serverArt'

/** A arte do topo da lista de canais: o banner do perfil (null = o padrão, cabeçalho liso). */
export function useServerHeaderArt(serverId: string | undefined): ServerArt | null {
  return resolveArt(useServerProfile(serverId)?.banner)
}

/**
 * A faixa fina atrás do cabeçalho, como a das linhas de membros: a arte entra
 * pela direita e o degradê da cor da barra deixa o nome legível à esquerda.
 * `fade`: a cor de fundo de onde o degradê sai. `active`: com o mouse ou o foco em
 * cima, o banner animado se mexe; fora disso, só o quadro parado.
 */
export default function ServerStripArt({
  art,
  fade = 'var(--bg-secondary)',
  active = false
}: {
  art: ServerArt
  fade?: string
  active?: boolean
}): React.JSX.Element {
  const motion = useBannerMotion()
  return (
    <div aria-hidden="true" className="absolute inset-0 -z-10" style={artBackground(art, API_BASE_URL, active && motion)}>
      <div
        className="absolute inset-0"
        style={{ background: `linear-gradient(90deg, ${fade} 10%, transparent 80%)` }}
      />
    </div>
  )
}
