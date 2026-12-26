import { createRemoteScreens, screenVideoOf, type ScreenParticipant } from './remoteScreens'

const publication = (source: string) => ({ source, setSubscribed: jest.fn() })

const participant = (identity: string, ...sources: string[]) => {
  const pubs = sources.map(publication)
  return { identity, trackPublications: new Map(pubs.map((p) => [p.source, p])), pub: (source: string) => pubs.find((p) => p.source === source)! }
}

const VIDEO = 'screen_share'
const SOUND = 'screen_share_audio'

describe('transmissões dos outros', () => {
  it('lista quem transmite pelo dono, sem repetir quem manda o som por outra conexão', () => {
    const screens = createRemoteScreens()
    const people: ScreenParticipant[] = [participant('ana', 'microphone', VIDEO), participant('ana:screen', SOUND), participant('bia:screen', VIDEO, SOUND), participant('caio', 'microphone')]
    expect(screens.sharers(people)).toEqual(['ana', 'bia'])
  })

  it('assistir baixa a imagem e o som, venham de quem vierem; parar desliga os dois', () => {
    const screens = createRemoteScreens()
    const ana = participant('ana', 'microphone', VIDEO)
    const sound = participant('ana:screen', SOUND)
    const bia = participant('bia', VIDEO, SOUND)
    screens.watch([ana, sound, bia], 'ana', true)
    expect(ana.pub(VIDEO).setSubscribed).toHaveBeenLastCalledWith(true)
    expect(sound.pub(SOUND).setSubscribed).toHaveBeenLastCalledWith(true)
    expect(bia.pub(SOUND).setSubscribed).not.toHaveBeenCalledWith(true)
    expect(ana.pub('microphone').setSubscribed).not.toHaveBeenCalled()
    screens.watch([ana, sound, bia], 'ana', false)
    expect(ana.pub(VIDEO).setSubscribed).toHaveBeenLastCalledWith(false)
    expect(sound.pub(SOUND).setSubscribed).toHaveBeenLastCalledWith(false)
  })

  it('o som que chega depois da imagem entra sozinho para quem já assiste', () => {
    const screens = createRemoteScreens()
    screens.watch([participant('ana', VIDEO)], 'ana', true)
    const late = participant('ana:screen', SOUND)
    screens.published(late, late.pub(SOUND))
    expect(late.pub(SOUND).setSubscribed).toHaveBeenLastCalledWith(true)
  })

  it('quem não assiste não baixa a imagem nem ouve o som (nem o da minha própria transmissão)', () => {
    const screens = createRemoteScreens()
    const mine = participant('eu:screen', SOUND)
    const ana = participant('ana', 'microphone', VIDEO, SOUND)
    screens.published(mine, mine.pub(SOUND))
    screens.published(ana, ana.pub(VIDEO))
    screens.published(ana, ana.pub(SOUND))
    screens.published(ana, ana.pub('microphone'))
    expect(mine.pub(SOUND).setSubscribed).toHaveBeenLastCalledWith(false)
    expect(ana.pub(VIDEO).setSubscribed).toHaveBeenLastCalledWith(false)
    expect(ana.pub(SOUND).setSubscribed).toHaveBeenLastCalledWith(false)
    expect(ana.pub('microphone').setSubscribed).not.toHaveBeenCalled()
  })

  it('a transmissão que eu assistia acabou: a próxima da mesma pessoa não entra (nem toca) sozinha', () => {
    const screens = createRemoteScreens()
    const ana = participant('ana', 'microphone', VIDEO, SOUND)
    screens.watch([ana], 'ana', true)
    screens.unpublished([ana], ana, ana.pub('microphone'))
    screens.published(ana, ana.pub(SOUND))
    expect(ana.pub(SOUND).setSubscribed).toHaveBeenLastCalledWith(true)
    ana.trackPublications.delete(VIDEO)
    screens.unpublished([ana], ana, ana.pub(VIDEO))
    const again = participant('ana', VIDEO, SOUND)
    screens.published(again, again.pub(VIDEO))
    screens.published(again, again.pub(SOUND))
    expect(again.pub(VIDEO).setSubscribed).toHaveBeenLastCalledWith(false)
    expect(again.pub(SOUND).setSubscribed).toHaveBeenLastCalledWith(false)
  })

  it('regressão: a imagem nova entrou antes de a antiga sair (troca de codec): continuo assistindo', () => {
    const screens = createRemoteScreens()
    const ana = participant('ana', VIDEO, SOUND)
    screens.watch([ana], 'ana', true)
    // O SDK já tirou a antiga da lista quando avisa; a nova está nela.
    const old = publication(VIDEO)
    screens.unpublished([ana], ana, old)
    const late = publication(SOUND)
    screens.published(ana, late)
    expect(late.setSubscribed).toHaveBeenLastCalledWith(true)
  })

  it('regressão: a imagem passou para a outra conexão da mesma pessoa: continuo assistindo', () => {
    const screens = createRemoteScreens()
    const [helper, ana] = [participant('ana:screen'), participant('ana', VIDEO, SOUND)]
    screens.watch([helper, ana], 'ana', true)
    screens.unpublished([helper, ana], helper, publication(VIDEO))
    screens.published(ana, ana.pub(SOUND))
    expect(ana.pub(SOUND).setSubscribed).toHaveBeenLastCalledWith(true)
  })

  it('ao sair da chamada esquece quem eu assistia', () => {
    const screens = createRemoteScreens()
    screens.watch([participant('ana', VIDEO)], 'ana', true)
    screens.reset()
    const again = participant('ana', VIDEO)
    screens.published(again, again.pub(VIDEO))
    expect(again.pub(VIDEO).setSubscribed).toHaveBeenLastCalledWith(false)
  })

  it('acha a publicação da tela pelo dono (telemetria)', () => {
    const bia = participant('bia:screen', VIDEO)
    expect(screenVideoOf([participant('ana', VIDEO), bia], 'bia')).toBe(bia.pub(VIDEO))
    expect(screenVideoOf([participant('ana:screen', SOUND)], 'ana')).toBeUndefined()
  })
})
