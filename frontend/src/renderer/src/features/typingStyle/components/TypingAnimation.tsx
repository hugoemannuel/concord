import {
  animTurn,
  HeartIcon,
  PencilIcon,
  TypingCoffeeArt,
  TypingKeyboardArt,
  TypingRocketArt,
  TypingStarsArt
} from '../../../shared/ui/icons'
import { knownAnimation, type TypingAnimationId } from '../lib/typingAnimations'

const parts = (count: number, shape: string): React.JSX.Element[] =>
  Array.from({ length: count }, (_, i) => <span key={i} className={`${shape} typing-anim`} style={animTurn(i)} />)

const DRAWINGS: Record<TypingAnimationId, () => React.ReactNode> = {
  pontinhos: () => parts(3, 'typing-dot'),
  onda: () => parts(5, 'typing-dot'),
  equalizador: () => parts(4, 'typing-bar'),
  teclado: () => <TypingKeyboardArt />,
  lapis: () => <PencilIcon size={16} className="typing-anim" />,
  foguete: () => <TypingRocketArt />,
  cafe: () => <TypingCoffeeArt />,
  coracao: () => <HeartIcon size={16} className="typing-anim" />,
  estrelas: () => <TypingStarsArt />
}

/** O desenho ao lado de "Fulano está digitando…" (movimento em assets/typingStyle.css). */
function TypingAnimation({ id }: { id: string | undefined }): React.JSX.Element {
  const known = knownAnimation(id)
  return (
    <span aria-hidden="true" className={`typing-art typing-art-${known}`}>
      {DRAWINGS[known]()}
    </span>
  )
}

export default TypingAnimation
