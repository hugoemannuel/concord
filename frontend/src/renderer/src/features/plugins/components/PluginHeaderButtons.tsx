import { useEffect, useRef, useState } from 'react'
import { headerPlugins } from '../lib/headerPlugins'
import { attachDismiss, focusOnEscape } from '../../../shared/lib/dismiss'
import type { ServerPlugin } from '../api/plugins'
import IconButton from '../../../shared/ui/IconButton'
import { PuzzleIcon } from '../../../shared/ui/icons'
import { useHeaderPlugins, type HeaderPlugins } from '../hooks/useHeaderPlugins'
import { pluginIcon } from '../lib/pluginIcon'
import ConsentModal from './ConsentModal'
import OpenPluginPanel from './OpenPluginPanel'
import PluginMenu from './PluginMenu'
import { usePluginBusy } from '../hooks/usePluginBusy'

/** O ícone de um plugin ligado (ou em teste): abre e fecha o painel dele. */
function PluginIconButton({ plugin, header }: { plugin: ServerPlugin; header: HeaderPlugins }): React.JSX.Element {
  const open = header.current?.id === plugin.id
  return (
    <IconButton
      icon={pluginIcon(plugin.icon)}
      label={plugin.name}
      variant="filled"
      className="max-md:size-10"
      aria-expanded={open}
      onClick={(e) => (open ? header.close() : void header.open(plugin, e.currentTarget))}
    />
  )
}

/** O painel aberto e a pergunta de permissão, por cima da barra. */
function HeaderPluginLayers({ header, channelId }: { header: HeaderPlugins; channelId?: string }): React.JSX.Element {
  const { current, serverId, testing, asking } = header
  return (
    <>
      {current && serverId && channelId && (
        <OpenPluginPanel
          // Outro canal, outra versão ou outro endereço: página nova, com o contexto certo.
          key={`${channelId} ${current.id} ${current.panel_url}`}
          plugin={current}
          place={{ serverId, channelId }}
          testing={testing !== null}
          onClose={header.close}
          anchorRef={header.anchor}
        />
      )}
      {asking && <ConsentModal plugin={asking} onAnswer={header.answer} />}
    </>
  )
}

/**
 * Barra do canal: o quebra-cabeça (com plugin instalado) abre o menu de liga/desliga,
 * e os plugins ligados ganham o próprio ícone ao lado (até MAX_HEADER_ICONS). O autor
 * testando um plugin vê o painel dele no canal em que estiver, mesmo sem instalar.
 */
export default function PluginHeaderButtons({ channelId }: { channelId?: string }): React.JSX.Element | null {
  const header = useHeaderPlugins()
  const { serverId, list, testing, anchor } = header
  const [menuOpen, setMenuOpen] = useState(false)
  const busy = usePluginBusy()
  const wrap = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!menuOpen) return undefined
    return attachDismiss(
      document,
      (n) => Boolean(wrap.current?.contains(n)),
      focusOnEscape(
        () => setMenuOpen(false),
        () => anchor.current?.focus()
      )
    )
  }, [menuOpen, anchor])

  // Último plugin desinstalado com o menu aberto: o menu não volta sozinho depois.
  const installed = list.length > 0
  useEffect(() => {
    if (!installed) setMenuOpen(false)
  }, [installed])

  if (!serverId || (!installed && !testing)) return null

  return (
    <div ref={wrap} className="flex items-center gap-2">
      {installed && (
        <IconButton
          icon={PuzzleIcon}
          label="Plugins"
          variant="filled"
          className="max-md:size-10"
          aria-haspopup="dialog"
          aria-expanded={menuOpen}
          onClick={(e) => {
            anchor.current = e.currentTarget
            setMenuOpen((v) => !v)
          }}
        />
      )}
      {headerPlugins(list).map((p) => (
        <PluginIconButton key={p.id} plugin={p} header={header} />
      ))}
      {menuOpen && (
        <PluginMenu
          serverId={serverId}
          plugins={list}
          busy={busy}
          onOpen={(p) => {
            setMenuOpen(false)
            void header.open(p, anchor.current)
          }}
          onEnable={(p) => {
            setMenuOpen(false)
            void header.enable(p)
          }}
        />
      )}
      <HeaderPluginLayers header={header} channelId={channelId} />
    </div>
  )
}
