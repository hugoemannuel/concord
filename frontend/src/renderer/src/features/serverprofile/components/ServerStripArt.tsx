import { API_BASE_URL } from '../../../shared/lib/config'
import type { ServerArt } from '../api/serverProfile'
import { useServerProfile } from '../hooks/useServerProfile'
import { artBackground, resolveArt } from '../lib/serverArt'

/** A arte do topo da lista de canais: o banner do perfil (null = o padrão, cabeçalho liso). */
export function useServerHeaderArt(serverId: string | undefined): ServerArt | null {
  return resolveArt(useServerProfile(serverId)?.banner)
}

/**
 * A faixa fina atrás do cabeçalho, como a das linhas de membros: a arte entra
 * pela direita e o degradê da cor da barra deixa o nome legível à esquerda.
 * `fade`: a cor de fundo de onde o degradê sai.
 */
export default function ServerStripArt({
  art,
  fade = 'var(--bg-secondary)'
}: {
  art: ServerArt
  fade?: string
}): React.JSX.Element {
  return (
    <div aria-hidden="true" className="absolute inset-0 -z-10" style={artBackground(art, API_BASE_URL)}>
      <div
        className="absolute inset-0"
        style={{ background: `linear-gradient(90deg, ${fade} 10%, transparent 80%)` }}
      />
    </div>
  )
}
