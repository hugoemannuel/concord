import { describe, expect, it } from 'vitest'
import { Perm } from '../../servers/lib/permissions'
import { fullBot } from './botFixture'
import { reviewNotes, reviewStat } from './reviewPlan'

describe('revisão da vitrine', () => {
  it('aponta o que merece atenção', () => {
    expect(reviewNotes(fullBot({ default_permissions: Perm.SEND_MESSAGES }))).toEqual([])
    const risky = fullBot({
      reads_messages: true,
      default_permissions: Perm.ADMINISTRATOR,
      interactions_url: 'https://x.test'
    })
    expect(reviewNotes(risky)).toEqual([
      'Lê todas as mensagens',
      'Pede Administrador',
      'Recebe os comandos num endereço de fora'
    ])
  })

  it('conta a fila', () => {
    expect([null, 0, 1, 3].map(reviewStat)).toEqual([null, 'Nenhum esperando', '1 esperando', '3 esperando'])
  })
})
