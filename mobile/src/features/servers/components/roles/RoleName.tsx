import { memo, useMemo } from 'react'
import { Text, type StyleProp, type TextStyle } from 'react-native'
import { inkRuns, type Stops } from '../../../profile/lib/name/nameInk'
import { roleInk, type ColoredRole } from '../../lib/roleInk'

interface RoleNameProps {
  name: string
  /** O cargo que dá a cor; ausente = a cor do estilo. */
  role: ColoredRole | undefined
  style?: StyleProp<TextStyle>
  numberOfLines?: number
}

const stopsOf = (ink: readonly string[]): Stops => ink.map((color, i) => [i / (ink.length - 1), color] as const)

/** O nome na cor do cargo. Degradê e holográfica pintam letra a letra (parado: não pesa em lista) e o nome continua um texto só. */
export const RoleName = memo(function RoleName({ name, role, style, numberOfLines }: RoleNameProps) {
  const ink = roleInk(role)
  const runs = useMemo(() => (ink.length > 1 ? inkRuns(name, stopsOf(ink)) : null), [name, ink])
  return (
    <Text numberOfLines={numberOfLines} style={[style, ink.length > 0 && { color: ink[0] }]}>
      {runs
        ? runs.map((run, i) => (
            <Text key={i} style={{ color: run.color }}>
              {run.text}
            </Text>
          ))
        : name}
    </Text>
  )
})
