import { useRef, type CSSProperties, type ReactNode } from 'react'
import { useResizeGesture } from '../hooks/useResizeGesture'
import { dragScale, STAGE_MIN, stageKeyStep, stageScale, type Point } from '../lib/liveSize'
import { useLiveSizeStore } from '../store/liveSizeStore'
import CornerHandle from './CornerHandle'

const BOX = '[data-live-size]'
const SCALE = '--live-scale'

const boxOf = (handle: HTMLElement): HTMLElement | null => handle.closest<HTMLElement>(BOX)

const useStageScale = (): number => useLiveSizeStore((s) => stageScale(s.stage))

/**
 * O espaço da live no palco, do tamanho que a pessoa escolheu e centrado. Quem
 * está dentro se ajusta a ele (container-type: size), então mudar de tamanho não
 * remonta o vídeo. No celular a live ocupa o palco todo.
 */
export function LiveSizeBox({ children }: { children: ReactNode }): React.JSX.Element {
  const scale = useStageScale()
  return (
    <div className="flex min-h-0 min-w-0 flex-1 items-center justify-center">
      <div
        data-live-size=""
        style={{ [SCALE]: scale } as CSSProperties}
        className="relative flex h-full w-full items-center justify-center [container-type:size] md:h-[calc(var(--live-scale)*100%)] md:w-[calc(var(--live-scale)*100%)] data-resizing:**:transition-none"
      >
        {children}
      </div>
    </div>
  )
}

/** Abraça uma live sozinha: a alça fica no canto da imagem, e não no do palco. */
export function LiveSizeFrame({ children }: { children: ReactNode }): React.JSX.Element {
  return (
    <div className="relative flex max-h-full max-w-full">
      {children}
      <LiveSizeHandle />
    </div>
  )
}

/**
 * A alça do tamanho da live. Durante o arrasto só a variável CSS da caixa muda,
 * sem re-render. Fica embaixo dos botões do vídeo (z-20); no toque, em que eles
 * não somem, vai para o outro canto.
 */
export function LiveSizeHandle(): React.JSX.Element {
  const scale = useStageScale()
  const setSize = useLiveSizeStore((s) => s.setSize)
  const resetSize = useLiveSizeStore((s) => s.resetSize)

  // Do último arrasto ou tecla: a caixa continua na tela se a alça sair (entrou outra live).
  const box = useRef<HTMLElement | null>(null)

  const show = (size: number, handle: HTMLElement): void => {
    box.current = boxOf(handle) ?? box.current
    box.current?.style.setProperty(SCALE, String(size))
    const percent = Math.round(size * 100)
    handle.setAttribute('aria-valuenow', String(percent))
    handle.setAttribute('aria-valuetext', `${percent}%`)
  }
  const settle = (size: number, handle: HTMLElement): void => {
    show(size, handle)
    box.current?.removeAttribute('data-resizing')
  }

  const handlers = useResizeGesture({
    begin: (from, handle) => {
      const rect = (boxOf(handle) ?? handle).getBoundingClientRect()
      const center: Point = { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 }
      return (p) => dragScale(scale, center, from, p)
    },
    preview: (size, handle) => {
      boxOf(handle)?.setAttribute('data-resizing', '')
      show(size, handle)
    },
    commit: (size, handle) => {
      settle(size, handle)
      setSize('stage', size)
    },
    cancel: (handle) => settle(scale, handle),
    reset: () => resetSize('stage'),
    keyStep: (key) => stageKeyStep(scale, key)
  })

  return (
    <CornerHandle
      label="Tamanho da transmissão"
      percent={Math.round(scale * 100)}
      min={Math.round(STAGE_MIN * 100)}
      grip={{ left: false, top: false }}
      className="-bottom-2 -right-2 z-10 pointer-coarse:-left-2 pointer-coarse:right-auto pointer-coarse:-scale-x-100"
      handlers={handlers}
    />
  )
}
