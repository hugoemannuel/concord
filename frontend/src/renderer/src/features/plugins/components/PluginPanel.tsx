import { useEffect, useReducer, useRef, useState, type ReactNode, type RefObject } from 'react'
import type { ServerPlugin } from '../api/plugins'
import { attachDismiss } from '../../../shared/lib/dismiss'
import { modalStack } from '../../../shared/lib/modalStack'
import {
  initialPanelState,
  panelReducer,
  startLoadTimer,
  type PanelState
} from '../lib/panelState'
import { pluginFrame } from '../lib/pluginFrame'
import type { PluginSession } from '../hooks/usePluginSession'
import { effectivePermissions } from '../lib/permissions'
import Button from '../../../shared/ui/Button'
import CloseButton from '../../../shared/ui/CloseButton'
import IconButton from '../../../shared/ui/IconButton'
import { FlagIcon, PinIcon } from '../../../shared/ui/icons'
import MobileSheet from '../../../shared/ui/MobileSheet'
import PluginFrame from './PluginFrame'
import ReportPluginModal from './ReportPluginModal'
import UnverifiedBadge from './UnverifiedBadge'

interface BodyProps {
  plugin: ServerPlugin
  state: PanelState
  session: Pick<PluginSession, 'createHost' | 'subscribe'>
  onLoad: () => void
  onLeft: () => void
  onRetry: () => void
}

const PROBLEM = {
  failed: { text: 'Não deu para abrir este plugin agora.', action: 'Tentar de novo' },
  left: { text: 'O plugin tentou abrir outra página no lugar dele.', action: 'Abrir de novo' }
} as const

/** Linha de autoria, iframe isolado e o aviso de falha. */
export function PluginPanelBody({ plugin, state, session, onLoad, onLeft, onRetry }: BodyProps): React.JSX.Element {
  const problem = state.status === 'failed' || state.status === 'left' ? PROBLEM[state.status] : null
  return (
    <>
      <p className="shrink-0 px-4 py-2 text-ds-xs text-muted">
        Plugin de @{plugin.author_username} · conteúdo de fora da Salinha
      </p>
      <div className="relative min-h-0 flex-1 overflow-hidden rounded-b-xl">
        {state.status !== 'left' && (
          <PluginFrame
            key={state.attempt}
            title={plugin.name}
            spec={pluginFrame(plugin)}
            permissions={effectivePermissions(plugin)}
            createHost={session.createHost}
            subscribe={session.subscribe}
            onLoad={onLoad}
            onLeft={onLeft}
          />
        )}
        {problem && (
          <div
            role="alert"
            className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-accent p-4 text-center"
          >
            <p className="text-ds-sm text-normal">{problem.text}</p>
            <Button variant="secondary" size="sm" onClick={onRetry}>
              {problem.action}
            </Button>
          </div>
        )}
      </div>
    </>
  )
}

interface HeaderProps {
  plugin: ServerPlugin
  pinned: boolean
  onPin: () => void
  onReport?: () => void
  onClose: () => void
}

function PanelHeader({ plugin, pinned, onPin, onReport, onClose }: HeaderProps): React.JSX.Element {
  return (
    <div className="flex shrink-0 items-center gap-1 border-b border-subtle py-2 pl-4 pr-2">
      <h3 className="min-w-0 truncate text-ds-sm font-semibold text-strong">{plugin.name}</h3>
      <UnverifiedBadge plugin={plugin} />
      <span className="ml-auto flex shrink-0 items-center">
        <IconButton
          icon={PinIcon}
          className={`max-md:hidden ${pinned ? 'text-brand' : ''}`}
          label={pinned ? 'Soltar o painel' : 'Manter o painel aberto'}
          aria-pressed={pinned}
          onClick={onPin}
        />
        {onReport && <IconButton icon={FlagIcon} label="Denunciar plugin" onClick={onReport} />}
        <CloseButton onClick={onClose} />
      </span>
    </div>
  )
}

interface PanelProps {
  plugin: ServerPlugin
  session: PluginSession
  /** Falso no teste do próprio autor. */
  canReport?: boolean
  onClose: () => void
  /** Botão que abriu: clicar nele não conta como fora (ele mesmo alterna). */
  anchorRef?: RefObject<HTMLElement | null>
  /** Perguntas do plugin por cima do painel. */
  children?: ReactNode
}

export default function PluginPanel({
  plugin,
  session,
  canReport = true,
  onClose,
  anchorRef,
  children
}: PanelProps): React.JSX.Element {
  const ref = useRef<HTMLDivElement>(null)
  const [state, dispatch] = useReducer(panelReducer, initialPanelState)
  const [pinned, setPinned] = useState(false)
  const [reporting, setReporting] = useState(false)

  // Esc não fecha com o foco dentro do iframe: o keydown de um iframe de outra origem não
  // chega ao `document`. O CloseButton e o clique fora continuam fechando. Com uma pergunta
  // aberta (modal), o clique e o Esc são dela; preso, só o X e o Esc fecham.
  useEffect(
    () =>
      attachDismiss(
        document,
        (n) => pinned || Boolean(ref.current?.contains(n) || anchorRef?.current?.contains(n)),
        () => {
          if (!modalStack.hasOpen()) onClose()
        }
      ),
    [onClose, anchorRef, pinned]
  )

  useEffect(() => {
    if (state.status !== 'loading') return undefined
    return startLoadTimer(() => dispatch('timeout'))
  }, [state.attempt, state.status])

  return (
    <>
      <MobileSheet>
        <div
          ref={ref}
          style={session.size}
          className="absolute right-4 top-14 z-50 flex max-h-[calc(100dvh-6rem)] max-w-[calc(100vw-2rem)] flex-col rounded-xl border border-subtle bg-accent shadow-2xl"
        >
          <PanelHeader
            plugin={plugin}
            pinned={pinned}
            onPin={() => setPinned((v) => !v)}
            onReport={canReport ? () => setReporting(true) : undefined}
            onClose={onClose}
          />
          <PluginPanelBody
            plugin={plugin}
            state={state}
            session={session}
            onLoad={() => dispatch('loaded')}
            // A página de fora (url) navega à vontade: o endereço é do autor.
            onLeft={() => plugin.source === 'hosted' && dispatch('left')}
            onRetry={() => dispatch('retry')}
          />
        </div>
      </MobileSheet>
      {children}
      {reporting && <ReportPluginModal plugin={plugin} onClose={() => setReporting(false)} />}
    </>
  )
}
