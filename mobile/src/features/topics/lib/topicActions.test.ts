import { editTopic, followTopic } from '../api/topics'
import { TOPIC_REQUESTS, topicActionItems } from './topicActions'
import { topicFixture as topic } from './topicFixture'

jest.mock('../api/topics', () => ({ editTopic: jest.fn(), followTopic: jest.fn(), leaveTopic: jest.fn() }))

const labels = (...args: Parameters<typeof topicActionItems>) => topicActionItems(...args).map((i) => i.label)
const nobody = { edit: false, moderate: false, lockedOut: false }
const author = { ...nobody, edit: true }
const mod = { ...author, moderate: true }

describe('topicActionItems', () => {
  it('quem só lê segue ou deixa de seguir', () => {
    expect(labels(topic(), nobody, { isPost: false, closed: false })).toEqual(['Seguir tópico', 'Participantes'])
    expect(labels(topic({ joined: true }), nobody, { isPost: true, closed: false })).toEqual(['Sair do post', 'Participantes'])
  })

  it('quem criou renomeia e fecha; quem modera também apaga', () => {
    expect(labels(topic({ joined: true }), author, { isPost: false, closed: false })).toEqual(['Sair do tópico', 'Participantes', 'Renomear tópico', 'Mudar inatividade', 'Fechar tópico'])
    expect(labels(topic({ joined: true }), mod, { isPost: false, closed: true })).toEqual(['Sair do tópico', 'Participantes', 'Renomear tópico', 'Mudar inatividade', 'Reabrir tópico', 'Apagar tópico'])
  })

  it('só o que saiu de uma mensagem leva até ela; só o post tem etiquetas', () => {
    expect(labels(topic({ source_message_id: 'm1' }), nobody, { isPost: false, closed: false })).toContain('Ir para a mensagem de origem')
    expect(labels(topic(), author, { isPost: true, closed: false })).toContain('Editar etiquetas')
    expect(labels(topic(), author, { isPost: false, closed: false })).not.toContain('Editar etiquetas')
  })

  it('no post, quem modera fixa no topo do fórum', () => {
    expect(labels(topic(), mod, { isPost: true, closed: false })).toContain('Fixar no topo')
    expect(labels(topic({ pinned: true }), mod, { isPost: true, closed: false })).toContain('Desafixar do topo')
  })
})

describe('TOPIC_REQUESTS', () => {
  it('cada ação vira o pedido certo', () => {
    void TOPIC_REQUESTS.close('t1')
    void TOPIC_REQUESTS.reopen('t1')
    void TOPIC_REQUESTS.pin('t1')
    void TOPIC_REQUESTS.unpin('t1')
    expect(jest.mocked(editTopic).mock.calls).toEqual([
      ['t1', { closed: true }],
      ['t1', { closed: false }],
      ['t1', { pinned: true }],
      ['t1', { pinned: false }]
    ])
    void TOPIC_REQUESTS.follow('t1')
    expect(followTopic).toHaveBeenCalledWith('t1')
  })
})
