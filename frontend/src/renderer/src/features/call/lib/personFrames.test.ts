import { describe, expect, it } from 'vitest'
import { personCamera, showMeInStrip, stripPeopleFrames } from './personFrames'

const stream = (name: string): MediaStream => ({ name }) as unknown as MediaStream
const person = (id: string): { id: string } => ({ id })

describe('stripPeopleFrames', () => {
  const people = [person('ana'), person('bia'), person('cai')]
  const ids = (frames: { person: { id: string } }[]): string[] => frames.map((f) => f.person.id)

  it('a câmera de quem está em destaque continua na faixa (issue #796)', () => {
    const cam = stream('ana')
    const frames = stripPeopleFrames(people, {
      availableScreens: ['ana'],
      videoStreams: { ana: cam },
      showNonVideo: false,
      exceptId: 'ana'
    })
    expect(frames).toEqual([{ person: people[0], video: cam }])
  })

  it('quem transmite e está com câmera aparece pela câmera, além da live', () => {
    const frames = stripPeopleFrames(people, {
      availableScreens: ['bia'],
      videoStreams: { bia: stream('bia') },
      showNonVideo: false
    })
    expect(ids(frames)).toEqual(['bia'])
  })

  it('"Sem vídeo" ligado: avatar de quem não transmite nem está em cima', () => {
    const frames = stripPeopleFrames(people, {
      availableScreens: ['bia'],
      videoStreams: {},
      showNonVideo: true,
      exceptId: 'ana'
    })
    expect(frames).toEqual([{ person: people[2], video: null }])
  })

  it('"Sem vídeo" desligado: só quem tem câmera', () => {
    const frames = stripPeopleFrames(people, {
      availableScreens: [],
      videoStreams: { cai: stream('cai') },
      showNonVideo: false
    })
    expect(ids(frames)).toEqual(['cai'])
  })

  it('mantém a ordem das pessoas', () => {
    const frames = stripPeopleFrames(people, {
      availableScreens: [],
      videoStreams: { cai: stream('cai'), ana: stream('ana') },
      showNonVideo: true
    })
    expect(ids(frames)).toEqual(['ana', 'bia', 'cai'])
  })
})

describe('personCamera', () => {
  const local = stream('eu')
  const remote = { ana: stream('ana') }

  it('a minha câmera vem do stream local', () => {
    expect(personCamera('eu', 'eu', local, remote)).toBe(local)
  })

  it('a dos outros vem das câmeras recebidas', () => {
    expect(personCamera('ana', 'eu', local, remote)).toBe(remote.ana)
  })

  it('sem câmera ligada é null', () => {
    expect(personCamera('bia', 'eu', local, remote)).toBeNull()
    expect(personCamera('eu', 'eu', null, remote)).toBeNull()
  })
})

describe('showMeInStrip', () => {
  const base = { hasCamera: false, showNonVideo: false, hasLive: false }

  it('com a minha câmera ligada eu sempre apareço, mesmo transmitindo', () => {
    expect(showMeInStrip({ ...base, hasCamera: true, hasLive: true })).toBe(true)
  })

  it('sem câmera, só com "Sem vídeo" ligado', () => {
    expect(showMeInStrip(base)).toBe(false)
    expect(showMeInStrip({ ...base, showNonVideo: true })).toBe(true)
  })

  it('sem câmera e com a minha live no palco, não ganho um avatar a mais', () => {
    expect(showMeInStrip({ ...base, showNonVideo: true, hasLive: true })).toBe(false)
  })
})
