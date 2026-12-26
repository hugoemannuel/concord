import { describe, expect, it } from 'vitest'
import { isOwnLiveServer } from './liveServer'

const SERVERS = ['https://salinha.example', 'https://reserva.example:8443']

describe('isOwnLiveServer', () => {
  it('aceita o servidor do build e os alternativos', () => {
    expect(isOwnLiveServer('wss://salinha.example', SERVERS)).toBe(true)
    expect(isOwnLiveServer('wss://reserva.example:8443/rtc', SERVERS)).toBe(true)
  })

  it('recusa outro servidor, outra porta e a conexão sem TLS', () => {
    expect(isOwnLiveServer('wss://mau.example', SERVERS)).toBe(false)
    expect(isOwnLiveServer('wss://salinha.example.mau.example', SERVERS)).toBe(false)
    expect(isOwnLiveServer('wss://salinha.example@mau.example', SERVERS)).toBe(false)
    expect(isOwnLiveServer('wss://reserva.example', SERVERS)).toBe(false)
    expect(isOwnLiveServer('ws://salinha.example', SERVERS)).toBe(false)
    expect(isOwnLiveServer('não é endereço', SERVERS)).toBe(false)
  })

  it('no dev, sem servidor no build: só o backend local', () => {
    expect(isOwnLiveServer('ws://localhost:8080', [])).toBe(true)
    expect(isOwnLiveServer('ws://localhost:7880', [])).toBe(false)
  })
})
