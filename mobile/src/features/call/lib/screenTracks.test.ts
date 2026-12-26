import { createScreenTracks } from './screenTracks'

const track = (id: string) => ({ id })

describe('faixas das transmissões que assisto', () => {
  it('a faixa chega e sai, e quem desenha é avisado', () => {
    const screens = createScreenTracks<{ id: string }>()
    const heard: string[] = []
    const off = screens.onChange((userId) => heard.push(userId))
    const video = track('v1')
    screens.arrived('ana', video)
    expect(screens.get('ana')).toBe(video)
    screens.left('ana', video)
    expect(screens.get('ana')).toBeUndefined()
    expect(heard).toEqual(['ana', 'ana'])
    off()
    screens.arrived('ana', video)
    expect(heard).toHaveLength(2)
  })

  it('regressão: a faixa nova chegou antes de a antiga sair: a saída da antiga não apaga a nova', () => {
    const screens = createScreenTracks<{ id: string }>()
    const [old, next] = [track('v1'), track('v2')]
    screens.arrived('ana', old)
    screens.arrived('ana', next)
    screens.left('ana', old)
    expect(screens.get('ana')).toBe(next)
    screens.left('ana', next)
    expect(screens.get('ana')).toBeUndefined()
  })

  it('ao sair da chamada não sobra nenhuma', () => {
    const screens = createScreenTracks<{ id: string }>()
    screens.arrived('ana', track('v1'))
    screens.clear()
    expect(screens.get('ana')).toBeUndefined()
  })
})
