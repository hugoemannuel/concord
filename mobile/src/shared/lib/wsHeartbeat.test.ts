import { createHeartbeat, HEARTBEAT_EVERY_MS, PONG_TIMEOUT_MS, PROBE_TIMEOUT_MS } from './wsHeartbeat'

function setup() {
  const ping = jest.fn()
  const onDead = jest.fn()
  return { ping, onDead, beat: createHeartbeat({ ping, onDead }) }
}

beforeEach(() => jest.useFakeTimers())
afterEach(() => jest.useRealTimers())

describe('createHeartbeat', () => {
  it('manda ping ao abrir e a cada intervalo; com resposta, segue viva', () => {
    const { ping, onDead, beat } = setup()
    beat.start()
    beat.noteAlive(true)
    for (let i = 0; i < 5; i++) {
      jest.advanceTimersByTime(HEARTBEAT_EVERY_MS)
      beat.noteAlive(true)
    }
    expect(ping).toHaveBeenCalledTimes(6)
    expect(onDead).not.toHaveBeenCalled()
  })

  it('o pong parou de vir: morta depois do prazo, uma vez só', () => {
    const { ping, onDead, beat } = setup()
    beat.start()
    beat.noteAlive(true)
    jest.advanceTimersByTime(HEARTBEAT_EVERY_MS + PONG_TIMEOUT_MS - 1)
    expect(onDead).not.toHaveBeenCalled()
    jest.advanceTimersByTime(1)
    expect(onDead).toHaveBeenCalledTimes(1)
    jest.advanceTimersByTime(HEARTBEAT_EVERY_MS * 4)
    expect(onDead).toHaveBeenCalledTimes(1)
    expect(ping).toHaveBeenCalledTimes(2)
  })

  it('qualquer evento do servidor conta como resposta', () => {
    const { onDead, beat } = setup()
    beat.start()
    beat.noteAlive(true)
    jest.advanceTimersByTime(HEARTBEAT_EVERY_MS)
    beat.noteAlive(false)
    jest.advanceTimersByTime(PONG_TIMEOUT_MS)
    expect(onDead).not.toHaveBeenCalled()
  })

  it('servidor antigo, que nunca respondeu pong: nunca conta como morta', () => {
    const { onDead, beat } = setup()
    beat.start()
    jest.advanceTimersByTime(HEARTBEAT_EVERY_MS * 20)
    expect(onDead).not.toHaveBeenCalled()
  })

  it('probe confere na hora, com prazo curto; parado, não faz nada', () => {
    const { ping, onDead, beat } = setup()
    beat.probe()
    expect(ping).not.toHaveBeenCalled()
    beat.start()
    beat.noteAlive(true)
    beat.probe()
    expect(ping).toHaveBeenCalledTimes(2)
    jest.advanceTimersByTime(PROBE_TIMEOUT_MS)
    expect(onDead).toHaveBeenCalledTimes(1)
  })
})
