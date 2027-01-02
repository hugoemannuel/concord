import { describe, expect, it } from 'vitest'
import { ApiError } from '../../../shared/api/client'
import { commentError, proposalImageError, saveProposalError, voiceCommentError } from './proposalErrors'
import { MAX_OPEN_PER_USER } from './proposals'

describe('commentError', () => {
  it('rápido demais e resposta a um comentário apagado têm texto próprio', () => {
    expect(commentError(new ApiError(429, 'x', 'rate_limited'))).toBe(
      'Calma! Você está comentando rápido demais.'
    )
    expect(commentError(new ApiError(400, 'invalid reply'))).toBe(
      'O comentário que você respondia não existe mais.'
    )
  })

  it('anexo que expirou usa o texto do chat', () => {
    expect(commentError(new ApiError(400, 'invalid attachment'))).toBe(
      'Um dos arquivos expirou; anexe de novo.'
    )
  })

  it('o resto: a mensagem do erro, ou a geral', () => {
    expect(commentError(new ApiError(500, 'caiu'))).toBe('caiu')
    expect(commentError(new Error('sem rede'))).toBe('sem rede')
    expect(commentError(null)).toBe('Não foi possível comentar.')
  })
})

describe('saveProposalError', () => {
  it('limite de propostas abertas e proposta de outra pessoa têm texto próprio', () => {
    expect(saveProposalError(new ApiError(409, 'x', 'too_many_open'), false)).toContain(
      `${MAX_OPEN_PER_USER} propostas em votação`
    )
    expect(saveProposalError(new ApiError(403, 'x'), true)).toBe(
      'Você não pode editar esta proposta.'
    )
  })

  it('o resto: a mensagem do erro, ou a geral de criar e de salvar', () => {
    expect(saveProposalError(new Error('sem rede'), false)).toBe('sem rede')
    expect(saveProposalError(null, true)).toBe('Não foi possível salvar a proposta.')
    expect(saveProposalError(null, false)).toBe('Não foi possível criar a proposta.')
  })
})

describe('proposalImageError', () => {
  it('grande demais, tipo errado e o resto', () => {
    expect(proposalImageError(new ApiError(413, 'x'))).toBe('A imagem tem mais de 8 MB.')
    expect(proposalImageError(new ApiError(415, 'x'))).toBe('Tipo de imagem não suportado.')
    expect(proposalImageError(new ApiError(500, 'x'))).toBe('Não foi possível enviar a imagem.')
    expect(proposalImageError(new Error('sem rede'))).toBe('Não foi possível enviar a imagem.')
  })
})

it('áudio do comentário: o envio que falhou diz o motivo dele; recusado o comentário, o do comentário', () => {
  expect(voiceCommentError(new ApiError(413, 'x'))).toBe('Arquivo maior que 25 MB.')
  expect(voiceCommentError(new ApiError(400, 'invalid reply'))).toBe('O comentário que você respondia não existe mais.')
  expect(voiceCommentError(new Error('cheio'))).toBe('cheio')
})
