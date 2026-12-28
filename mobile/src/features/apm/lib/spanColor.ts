import { colors } from '../../../shared/theme/tokens'
import { VIZ } from '../../../shared/ui/chart/ChartFrame'

/** A cor de cada camada de um pedido: o código, o banco e os serviços de fora. */
export const SPAN_COLOR = { app: VIZ[1], db: VIZ[2], other: colors.textMuted } as const
