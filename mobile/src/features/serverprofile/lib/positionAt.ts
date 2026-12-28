import { IMAGE_POSITIONS } from '../../appearance/lib/imagePosition'

const third = (n: number): number => Math.min(2, Math.max(0, Math.floor(n * 3)))

/** O dedo na imagem (0 a 1 nos dois eixos) → a posição da grade de três por três. */
export const positionAt = (x: number, y: number): string => IMAGE_POSITIONS[third(y) * 3 + third(x)].id
