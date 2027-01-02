/** O pedaço interno do livekit-client (2.23) em que o selo mexe: a conexão de subida ou a de descida. */
interface Transport {
  _pc: object | null
  pendingCandidates: unknown[]
  close: () => void
  addIceCandidate: (candidate: unknown) => Promise<void>
  setRemoteDescription: (description: unknown, offerId: number) => Promise<boolean>
}

interface RoomLike {
  engine?: { on?: (event: 'transportsCreated', listener: (...transports: (Transport | undefined)[]) => void) => unknown }
}

function seal(transport: Transport): void {
  const { close, addIceCandidate, setRemoteDescription } = transport
  let closed = false
  transport.close = () => {
    const last = transport._pc
    close()
    if (closed || !last) return
    closed = true
    transport.pendingCandidates = []
    // O `pc` do SDK cria uma conexão nova quando não há nenhuma: fechada, ele passa a devolver a que fechou.
    Object.defineProperty(transport, 'pc', { get: () => last })
  }
  transport.addIceCandidate = async (candidate) => (closed ? undefined : addIceCandidate.call(transport, candidate))
  transport.setRemoteDescription = async (description, offerId) => (closed ? false : setRemoteDescription.call(transport, description, offerId))
}

/**
 * Conexão fechada continua fechada. No livekit-client, o que o servidor manda depois da saída (um candidato, a resposta
 * que ainda estava sendo aplicada) reabre a conexão: sobra uma nativa sem dono e cada candidato vira um erro solto
 * ("The remote description was null", "Local fingerprint does not match identity"). Chamar logo depois do `new Room`.
 * Campo interno do SDK: devolve false se ele não existir.
 */
export function sealTransports(room: RoomLike): boolean {
  if (!room.engine?.on) return false
  room.engine.on('transportsCreated', (...transports) => transports.forEach((transport) => transport && seal(transport)))
  return true
}
