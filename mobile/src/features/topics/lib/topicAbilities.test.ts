import { Perm } from '../../servers/lib/permissions'
import { topicAbilities } from './topicAbilities'
import { topicFixture as topic } from './topicFixture'

const MEMBER = Perm.VIEW_CHANNEL | Perm.SEND_MESSAGES
const MOD = MEMBER | Perm.MANAGE_MESSAGES

describe('topicAbilities', () => {
  it('quem criou renomeia e fecha, mas não apaga nem fixa', () => {
    expect(topicAbilities(topic(), 'ana', MEMBER)).toEqual({ edit: true, moderate: false, lockedOut: false })
  })

  it('os outros só olham; quem modera faz tudo', () => {
    expect(topicAbilities(topic(), 'bia', MEMBER)).toEqual({ edit: false, moderate: false, lockedOut: false })
    expect(topicAbilities(topic(), 'bia', MOD)).toEqual({ edit: true, moderate: true, lockedOut: false })
  })

  it('fechado pela moderação: nem quem criou mexe; quem modera continua escrevendo', () => {
    expect(topicAbilities(topic({ locked: true }), 'ana', MEMBER)).toEqual({ edit: false, moderate: false, lockedOut: true })
    expect(topicAbilities(topic({ locked: true }), 'bia', MOD)).toEqual({ edit: true, moderate: true, lockedOut: false })
  })

  it('sem o tópico ou sem as permissões ainda, nada de moderação', () => {
    expect(topicAbilities(undefined, 'ana', MOD)).toEqual({ edit: false, moderate: false, lockedOut: false })
    expect(topicAbilities(topic(), 'ana', null)).toEqual({ edit: true, moderate: false, lockedOut: false })
  })

  it('quem criou e perdeu a permissão de escrever no canal não edita mais (o servidor recusa)', () => {
    expect(topicAbilities(topic(), 'ana', Perm.VIEW_CHANNEL).edit).toBe(false)
  })
})
