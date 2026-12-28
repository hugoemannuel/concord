import { composerButtons } from './composerButtons'

const base = { editing: false, online: true, busy: false, blocked: false, canAttach: true, text: 'oi', drafts: [] }

describe('botões do campo', () => {
  it('com texto envia; sem rede, na espera do modo lento, ocupado ou passando do limite, não', () => {
    expect(composerButtons(base)).toEqual({ canSend: true, canPress: true, showMic: false })
    for (const over of [{ online: false }, { blocked: true }, { busy: true }, { text: 'a'.repeat(4001) }]) {
      expect(composerButtons({ ...base, ...over })).toMatchObject({ canSend: false, canPress: false })
    }
  })

  it('campo vazio: microfone, a não ser que não possa mandar arquivo ou esteja editando', () => {
    expect(composerButtons({ ...base, text: ' ' }).showMic).toBe(true)
    expect(composerButtons({ ...base, text: '', canAttach: false }).showMic).toBe(false)
    expect(composerButtons({ ...base, text: '', editing: true }).showMic).toBe(false)
  })

  it('editando: salvar vale mesmo vazio (apagar a legenda) e no modo lento', () => {
    expect(composerButtons({ ...base, editing: true, text: '', blocked: true }).canPress).toBe(true)
  })
})
