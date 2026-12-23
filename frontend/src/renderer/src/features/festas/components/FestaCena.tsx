import { useEffect, useRef, useState } from 'react'
import '../../../assets/festas.css'
import Button from '../../../shared/ui/Button'
import CloseButton from '../../../shared/ui/CloseButton'
import { useCena } from '../hooks/useCena'
import type { FestaKind } from '../lib/agenda'
import { arteOf, type Arte } from '../lib/arte'
import type { Fase } from '../lib/cena/roteiro'
import { festaTexts, type FestaTexts } from '../lib/textos'

/** O tempo da saída (igual a festa-sai no festas.css). */
const LEAVE_MS = 450

interface Props {
  kind: FestaKind
  /** Segundos até a virada ao abrir (0 = a festa já começou). */
  countdown: number
  /** O ano que chega ("2027"), para o ano novo. */
  year: string
  name: string
  /** A pessoa não está digitando: a festa pode receber o foco (Esc, Enter). */
  takeFocus: boolean
  onClose: () => void
}

const prefersStill = (): boolean =>
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
const usesTouch = (): boolean => window.matchMedia?.('(pointer: coarse)').matches ?? false

/** A ilustração de fundo; no Natal, a vila apagada com a acesa por cima, revelada pela luz do trenó. */
function Paisagem({ arte }: { arte: Arte }): React.JSX.Element {
  return (
    <>
      <img className="festa-arte" src={arte.fundo} alt="" draggable={false} />
      {arte.acesa && (
        <img className="festa-arte festa-acesa" src={arte.acesa} alt="" draggable={false} />
      )}
    </>
  )
}

/** O letreiro e, logo depois, a mensagem; o leitor de tela ouve os dois de uma vez. */
function Letreiro({
  fase,
  src,
  texts
}: {
  fase: Fase
  src: string
  texts: FestaTexts
}): React.JSX.Element {
  const titled = fase === 'titulo' || fase === 'mensagem'
  return (
    <>
      {titled && (
        <div className="festa-centro">
          <img className="festa-letreiro" src={src} alt={texts.title} draggable={false} />
          {fase === 'mensagem' && <p className="festa-mensagem">{texts.message}</p>}
        </div>
      )}
      <p className="sr-only" role="status">
        {titled ? `${texts.title}. ${texts.message}` : ''}
      </p>
    </>
  )
}

/**
 * A festa em tela cheia, por cima do app (não da barra de título): a cena roda
 * sozinha e fica até a pessoa fechar, no botão, no X ou no Esc. Clicar no céu
 * solta fogos.
 */
function FestaCena({ kind, countdown, year, name, takeFocus, onClose }: Props): React.JSX.Element {
  const stage = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const sleigh = useRef<HTMLImageElement>(null)
  const [still] = useState(prefersStill)
  const [touch] = useState(usesTouch)
  const [leaving, setLeaving] = useState(false)
  const { fase, count, tall, ready, tap } = useCena(
    kind,
    countdown,
    year,
    { stage, canvas, sleigh },
    still
  )
  const texts = festaTexts(kind, name, year)
  const arte = arteOf(kind, tall)

  useEffect(() => {
    if (!leaving) return
    const timer = setTimeout(onClose, LEAVE_MS)
    return () => clearTimeout(timer)
  }, [leaving, onClose])

  // O Esc da festa não pode fechar também o que está por baixo.
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key !== 'Escape') return
      e.preventDefault()
      e.stopPropagation()
      setLeaving(true)
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [])

  // Quem está digitando segue digitando; os outros ficam com o foco na festa.
  useEffect(() => {
    if (!takeFocus) return
    const before = document.activeElement as HTMLElement | null
    stage.current?.focus({ preventScroll: true })
    return () => before?.focus?.({ preventScroll: true })
  }, [takeFocus])

  return (
    <div
      ref={stage}
      role="dialog"
      aria-label={texts.title}
      tabIndex={-1}
      className="festa"
      data-festa={kind}
      data-still={still || undefined}
      data-ready={ready || undefined}
      data-leaving={leaving || undefined}
      onPointerDown={(e) => {
        if ((e.target as HTMLElement).closest('button') === null) tap(e.clientX, e.clientY)
      }}
    >
      <Paisagem arte={arte} />
      {kind === 'natal' && !still && (
        <img
          ref={sleigh}
          className="festa-treno"
          src={arte.treno}
          alt=""
          width={720}
          height={257}
          draggable={false}
        />
      )}
      <canvas ref={canvas} className="festa-canvas" aria-hidden="true" />
      {count !== null && (
        <span key={count} className="festa-conta tabular-nums" aria-hidden="true">
          {count}
        </span>
      )}
      <Letreiro fase={fase} src={arte.letreiro} texts={texts} />
      {fase === 'mensagem' && (
        <div className="festa-pe">
          <Button variant="support" size="lg" onClick={() => setLeaving(true)}>
            {texts.button}
          </Button>
          {!still && <p className="festa-dica">{touch ? texts.hintTouch : texts.hint}</p>}
        </div>
      )}
      <CloseButton className="festa-fechar" onClick={() => setLeaving(true)} />
    </div>
  )
}

export default FestaCena
