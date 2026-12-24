// Cópia do desktop (frontend/src/renderer/src/features/joinrequests/lib/pendingLabel.ts): mantenha os dois iguais.
/** "1 pedido de entrada", "3 pedidos de entrada". */
export const pendingLabel = (n: number): string =>
  n === 1 ? '1 pedido de entrada' : `${n} pedidos de entrada`
