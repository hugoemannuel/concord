import { typingSegments, type TypingSegment, type TypingStyle } from '../../chat/lib/typing'
import TypingAnimation from './TypingAnimation'

function Segment({ segment }: { segment: TypingSegment }): React.JSX.Element {
  if (segment.bold) return <strong className="font-semibold text-normal">{segment.text}</strong>
  // <bdi>: um texto da direita para a esquerda não passa na frente do nome.
  return segment.phrase ? <bdi>{segment.text}</bdi> : <span>{segment.text}</span>
}

/** "Fulano está digitando…": o desenho e a frase, no chat e na prévia. */
function TypingLine({ names, style }: { names: string[]; style?: TypingStyle }): React.JSX.Element | null {
  const segments = typingSegments(names, style?.phrase)
  if (segments.length === 0) return null
  return (
    <>
      <TypingAnimation id={style?.animation} />
      <span className="truncate">
        {segments.map((s, i) => (
          <Segment key={i} segment={s} />
        ))}
      </span>
    </>
  )
}

export default TypingLine
