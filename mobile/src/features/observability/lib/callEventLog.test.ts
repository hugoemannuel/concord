import { createCallEventLog } from './callEventLog'

function setup(callId = 'c1') {
  let now = 0
  let call = callId
  const log = createCallEventLog(
    () => now,
    () => call
  )
  return { log, at: (t: number) => (now = t), enter: (id: string) => (call = id) }
}

describe('createCallEventLog', () => {
  it('junta os eventos na ordem, com a hora de cada um, e limpa ao levar', () => {
    const { log, at } = setup()
    log.add('segundo_plano')
    at(3000)
    log.add('reconectou', '3 s')
    expect(log.take('c1')).toEqual([
      { type: 'segundo_plano', detail: '', at: 0 },
      { type: 'reconectou', detail: '3 s', at: 3000 }
    ])
    expect(log.take('c1')).toEqual([])
  })

  it('guarda no máximo 8 (os mais novos) e descarta os de mais de 5 min', () => {
    const { log, at } = setup()
    log.add('velho')
    at(6 * 60_000)
    for (let i = 0; i < 10; i++) log.add(`e${i}`)
    expect(log.take('c1').map((e) => e.type)).toEqual(['e2', 'e3', 'e4', 'e5', 'e6', 'e7', 'e8', 'e9'])
  })

  // Regressão: ao trocar de canal, a queda de uma chamada ia na sessão da outra.
  it('a sessão de uma chamada não leva o que é de outra', () => {
    const { log, enter } = setup('c1')
    log.add('reconectou', '3 s')
    enter('c2')
    log.add('rede_trocou', 'wifi → none')
    expect(log.take('c2').map((e) => e.type)).toEqual(['rede_trocou'])
    expect(log.takeStray('c2')).toEqual([{ callId: 'c1', events: [{ type: 'reconectou', detail: '3 s', at: 0 }] }])
  })

  // Regressão: 212 das 234 sessões sem chamada na produção eram só "saiu do app" de uma chamada de segundos.
  it('sem sessão, só a falha e a queda valem uma sessão só para elas', () => {
    const { log, enter } = setup('c1')
    log.add('segundo_plano')
    expect(log.pending()).toBe(false)
    expect(log.takeStray(null)).toEqual([])
    enter('')
    log.add('conexao_falhou', 'entrando (acesso): x')
    expect(log.pending()).toBe(true)
    expect(log.takeStray(null)).toMatchObject([{ callId: '', events: [{ type: 'conexao_falhou' }] }])
    expect(log.pending()).toBe(false)
  })
})
