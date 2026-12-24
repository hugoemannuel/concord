interface Props {
  count: number
  index: number
  running: boolean
  /** A tela da vez avança sozinha (não a última, nem com movimento reduzido). */
  timed: boolean
  onDone: () => void
}

/** A barra em pedaços: o tempo da tela é a própria animação do pedaço da vez. */
function Progresso({ count, index, running, timed, onDone }: Props): React.JSX.Element {
  return (
    <div className="rt-progresso" data-parada={running ? undefined : true} aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <span key={i}>
          {i < index && <b data-cheia />}
          {i === index && <b key={index} data-andando={timed || undefined} data-cheia={timed ? undefined : true} onAnimationEnd={onDone} />}
        </span>
      ))}
    </div>
  )
}

export default Progresso
