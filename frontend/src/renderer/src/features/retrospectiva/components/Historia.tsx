import { useEffect, useMemo, useRef } from 'react'
import { createPortal } from 'react-dom'
import { useModalBehavior } from '../../../shared/hooks/useModalBehavior'
import { trapTab } from '../../../shared/lib/focusTrap'
import CloseButton from '../../../shared/ui/CloseButton'
import IconButton from '../../../shared/ui/IconButton'
import { PauseIcon, PlayIcon } from '../../../shared/ui/icons'
import type { RetroStory } from '../api/retrospectiva'
import { useReducedMotion } from '../hooks/useReducedMotion'
import { useStoryPlayer } from '../hooks/useStoryPlayer'
import { screensFor, type ScreenId } from '../lib/screens'
import { titleLook } from '../lib/titleLook'
import Progresso from './Progresso'
import { TELAS } from './telas'
import './retrospectiva.css'
import './telas.css'
import './cenas.css'

interface Props {
  story: RetroStory
  year: number
  onClose: () => void
  /** Em que tela começar (só a prévia de desenvolvimento usa). */
  start?: number
}

/** No título, o topo usa a cor do texto da parede dele. */
const inkOf = (id: ScreenId, story: RetroStory): React.CSSProperties | undefined =>
  id === 'titulo' ? ({ '--tinta': titleLook(story.title.key).onWall } as React.CSSProperties) : undefined

/**
 * A Retrospectiva em tela cheia, uma tela por vez. Toque, setas ou espaço
 * avançam; o terço da esquerda volta; segurar pausa; Esc fecha.
 */
function Historia({ story, year, onClose, start = 0 }: Props): React.JSX.Element {
  const root = useRef<HTMLDivElement>(null)
  const screens = useMemo(() => screensFor(story), [story])
  const { state, running, act, onKeyDown, stage } = useStoryPlayer(screens.length, start)
  const reduced = useReducedMotion()

  // O foco fica no palco, e não no primeiro botão: assim o espaço avança.
  useEffect(() => root.current?.focus(), [])
  useModalBehavior(true, onClose, root)

  const last = state.index === screens.length - 1
  const timed = !last && !reduced
  const current = screens[state.index]

  const screen = (index: number, entering: boolean): React.JSX.Element => {
    const Tela = TELAS[screens[index]]
    return (
      <section
        key={index}
        className="rt-tela"
        data-tela={screens[index]}
        data-entra={entering || undefined}
        aria-label={`${index + 1} de ${screens.length}`}
        aria-hidden={entering ? undefined : true}
        inert={!entering}
        onAnimationEnd={(e) => e.target === e.currentTarget && act('settle')}
      >
        <Tela story={story} year={year} onRestart={() => act('restart')} />
      </section>
    )
  }

  return createPortal(
    <div
      ref={root}
      role="dialog"
      aria-modal="true"
      aria-label={`Sua retrospectiva de ${year}`}
      tabIndex={-1}
      className="rt app-no-drag"
      data-parada={running ? undefined : true}
      onKeyDown={(e) => {
        trapTab(e, root.current)
        onKeyDown(e)
      }}
    >
      <div className="rt-palco" aria-live="polite" {...stage}>
        {state.from !== null && !reduced && screen(state.from, false)}
        {screen(state.index, true)}
      </div>
      <header className="rt-topo" data-tela={current} style={inkOf(current, story)}>
        <Progresso count={screens.length} index={state.index} running={running} timed={timed} onDone={() => act('next')} />
        <div className="rt-controles">
          <span>Retrospectiva {year}</span>
          {timed && (
            <IconButton
              icon={state.paused ? PlayIcon : PauseIcon}
              label={state.paused ? 'Continuar' : 'Pausar'}
              size="lg"
              onClick={() => act('toggle')}
            />
          )}
          <CloseButton size="lg" label="Fechar retrospectiva" onClick={onClose} />
        </div>
      </header>
    </div>,
    document.body
  )
}

export default Historia
