import type { ServerArt, ServerTheme } from '../../api/serverProfile'
import { useLookPreview } from '../../hooks/useLookPreview'
import { resolveArt } from '../../lib/serverArt'
import ServerStripArt from '../ServerStripArt'

/** A miniatura tem uns 300 px e o app, umas quatro vezes isso: o desfoque encolhe junto. */
const BLUR_SCALE = 4

/** A janela atrás dos painéis, como a .app-window-fill do app. */
function PreviewWindow({ blur }: { blur: number }): React.JSX.Element {
  return (
    <div
      className="absolute -inset-3 -z-10"
      style={{
        backgroundImage: 'var(--app-image)',
        backgroundPosition: 'var(--app-image-position, center)',
        backgroundSize: 'cover',
        filter: blur > 0 ? `blur(${blur / BLUR_SCALE}px)` : undefined
      }}
    />
  )
}

function PreviewChannels({ art, serverName }: { art: ServerArt | null; serverName: string }): React.JSX.Element {
  return (
    <div className="flex w-2/5 min-w-0 flex-col border-r border-subtle bg-secondary">
      <div className="relative isolate flex h-12 shrink-0 items-center border-b border-subtle px-3 text-ds-sm font-semibold text-strong">
        {art && <ServerStripArt art={art} />}
        <span className="truncate">{serverName}</span>
      </div>
      <div className="flex flex-col gap-1 p-2">
        <span className="truncate rounded bg-selected px-2 py-1 font-medium text-interactive-active"># geral</span>
        <span className="truncate px-2 py-1 text-interactive-normal"># jogos</span>
      </div>
    </div>
  )
}

function PreviewChat(): React.JSX.Element {
  return (
    <div className="flex min-w-0 flex-1 flex-col justify-between gap-2 bg-primary p-3">
      <div className="flex flex-col gap-2">
        <p className="min-w-0">
          <span className="font-semibold text-strong">Ana</span> <span className="text-faint">agora</span>
          <span className="block text-normal">Bora jogar hoje?</span>
        </p>
        <span className="self-start rounded-lg border border-normal bg-surface px-2 py-1 text-secondary">Só se for agora!</span>
      </div>
      <div className="flex items-center gap-2">
        <span className="min-w-0 flex-1 truncate rounded-md border border-normal bg-input px-2 py-1 text-muted">Conversar em #geral</span>
        <span className="shrink-0 rounded-md bg-brand px-2 py-1 font-semibold text-white">Enviar</span>
      </div>
    </div>
  )
}

/** O fundo do rascunho numa miniatura do app, com o banner no topo da lista de canais. */
export default function LookPreview({
  theme,
  banner,
  serverName
}: {
  theme: ServerTheme
  banner: ServerArt
  serverName: string
}): React.JSX.Element {
  const { themeKey, scheme, blur } = useLookPreview(theme)
  return (
    <div role="img" aria-label="Prévia do fundo no servidor" className="overflow-hidden rounded-lg border border-subtle">
      <div
        data-theme={themeKey}
        data-scheme={scheme}
        className="theme-shape-base relative isolate flex h-52 overflow-hidden bg-app font-sans text-ds-xs"
      >
        <PreviewWindow blur={blur} />
        <PreviewChannels art={resolveArt(banner)} serverName={serverName} />
        <PreviewChat />
      </div>
    </div>
  )
}
