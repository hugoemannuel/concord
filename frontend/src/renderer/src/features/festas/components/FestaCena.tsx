import { useEffect, useRef, useState } from 'react'
import letreiroAnoNovo from '../../../assets/festas/feliz-ano-novo.webp'
import letreiroNatal from '../../../assets/festas/feliz-natal.webp'
import praiaTall from '../../../assets/festas/praia-pe.webp'
import praia from '../../../assets/festas/praia.webp'
import vilaAcesaTall from '../../../assets/festas/vila-acesa-pe.webp'
import vilaAcesa from '../../../assets/festas/vila-acesa.webp'
import vilaApagadaTall from '../../../assets/festas/vila-apagada-pe.webp'
import vilaApagada from '../../../assets/festas/vila-apagada.webp'
import treno from '../../../assets/natal/treno-dourado.webp'
import '../../../assets/festas.css'
import Button from '../../../shared/ui/Button'
import CloseButton from '../../../shared/ui/CloseButton'
import { useCena } from '../hooks/useCena'
import type { FestaKind } from '../lib/agenda'
import { festaTexts } from '../lib/textos'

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
function Paisagem({ kind, tall }: { kind: FestaKind; tall: boolean }): React.JSX.Element {
  if (kind === 'ano_novo')
    return <img className="festa-arte" src={tall ? praiaTall : praia} alt="" draggable={false} />
  return (
    <>
      <img
        className="festa-arte"
        src={tall ? vilaApagadaTall : vilaApagada}
        alt=""
        draggable={false}
      />
      <img
        className="festa-arte festa-acesa"
        src={tall ? vilaAcesaTall : vilaAcesa}
        alt=""
        draggable={false}
      />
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
  const { fase, count, tall, tap } = useCena(
    kind,
    countdown,
    year,
    { stage, canvas, sleigh },
    still
  )
  const texts = festaTexts(kind, name, year)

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

  const titled = fase === 'titulo' || fase === 'mensagem'
  return (
    <div
      ref={stage}
      role="dialog"
      aria-label={texts.title}
      tabIndex={-1}
      className="festa"
      data-festa={kind}
      data-still={still || undefined}
      data-leaving={leaving || undefined}
      onPointerDown={(e) => {
        if ((e.target as HTMLElement).closest('button') === null) tap(e.clientX, e.clientY)
      }}
    >
      <Paisagem kind={kind} tall={tall} />
      {kind === 'natal' && !still && (
        <img
          ref={sleigh}
          className="festa-treno"
          src={treno}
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
      {titled && (
        <div className="festa-centro">
          <img
            className="festa-letreiro"
            src={kind === 'natal' ? letreiroNatal : letreiroAnoNovo}
            alt={texts.title}
            draggable={false}
          />
          {fase === 'mensagem' && <p className="festa-mensagem">{texts.message}</p>}
        </div>
      )}
      {fase === 'mensagem' && (
        <div className="festa-pe">
          <Button variant="support" size="lg" onClick={() => setLeaving(true)}>
            {texts.button}
          </Button>
          {!still && <p className="festa-dica">{touch ? texts.hintTouch : texts.hint}</p>}
        </div>
      )}
      <CloseButton className="festa-fechar" onClick={() => setLeaving(true)} />
      <p className="sr-only" role="status">
        {titled ? `${texts.title}. ${texts.message}` : ''}
      </p>
    </div>
  )
}

export default FestaCena
