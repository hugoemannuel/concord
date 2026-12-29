import { memo, type ComponentType } from 'react'
import type { StyleProp, TextStyle } from 'react-native'
import { useNameFont } from '../../hooks/useNameFont'
import { useNameMotion } from '../../hooks/nameClock'
import { splitNameStyle } from '../../lib/name/nameBox'
import { nameEndRoom, nameLook, withRoleColors, type LettersEffect, type NameLook } from '../../lib/name/nameLook'
import { resolveNameStyle, type NameStyle } from '../../lib/nameStyle'
import { useNameStyleStore } from '../../store/nameStyleStore'
import { BandsName, FlowName, GlitchName, GlowName, PulseName, SparkleName, TypedName, WaveName } from './MovingName'
import type { NameParts } from './NameText'
import { StillName } from './StillName'

interface StyledNameProps {
  name: string
  /** De quem é: com ele, vale o estilo mais novo da pessoa. */
  userId?: string
  /** O estilo que veio junto. null = há apelido em uso: sem estilo nenhum. */
  nameStyle?: Partial<NameStyle> | null
  /** As cores do cargo: só entram quando o estilo da pessoa não tem cor nem efeito. */
  roleColors?: readonly string[]
  style?: StyleProp<TextStyle>
  numberOfLines?: number
}

const LETTERS: Record<LettersEffect, ComponentType<{ color?: string } & NameParts>> = { pulse: PulseName, glitch: GlitchName, wave: WaveName, sparkle: SparkleName, typewriter: TypedName }

/** Só os nomes com efeito animado escutam o app e a tela. Parado, o que só se mexe é o nome na cor escolhida. */
function MovableName({ look, ...parts }: { look: Exclude<NameLook, { kind: 'still' }> } & NameParts) {
  const moving = useNameMotion()
  if (look.kind === 'flow') return <FlowName look={look} moving={moving} {...parts} />
  if (look.kind === 'bands') return <BandsName look={look} moving={moving} {...parts} />
  if (look.kind === 'glow') return <GlowName look={look} moving={moving} {...parts} />
  if (!moving) return <StillName look={{ kind: 'still', color: look.color }} {...parts} />
  const Letters = LETTERS[look.effect]
  return <Letters color={look.color} {...parts} />
}

/**
 * Nome de exibição com a fonte e o efeito que a pessoa escolheu, como no desktop (components/StyledName.tsx).
 * Serve no lugar de um <Text>: recebe o mesmo `style` e `numberOfLines`. Não vai dentro de outro <Text>.
 */
export const StyledName = memo(function StyledName({ name, userId, nameStyle, roleColors, style, numberOfLines = 1 }: StyledNameProps) {
  const live = useNameStyleStore((s) => (userId ? s.styles[userId] : undefined))
  const resolved = resolveNameStyle(nameStyle === null ? null : (live ?? nameStyle))
  const fontFamily = useNameFont(resolved.font)
  const look = withRoleColors(nameLook(resolved), roleColors)
  const { box, text, size } = splitNameStyle(style)
  const paddingRight = nameEndRoom(resolved) * size
  const parts: NameParts = { name, lines: numberOfLines, size, box, text: [text, fontFamily ? { fontFamily } : null, paddingRight > 0 ? { paddingRight } : null] }
  return look.kind === 'still' ? <StillName look={look} {...parts} /> : <MovableName look={look} {...parts} />
})
