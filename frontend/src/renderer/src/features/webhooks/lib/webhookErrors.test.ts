import { describe, expect, it } from 'vitest'
import { ApiError } from '../../../shared/api/client'
import { webhookErrorText } from './webhookErrors'

describe('webhookErrorText', () => {
  it.each([
    [new ApiError(400, 'x', 'webhook_limit'), '15 webhooks'],
    [new ApiError(403, 'x', 'missing_permission'), 'permissão'],
    [new ApiError(429, 'x'), 'Espere'],
    [new ApiError(500, 'boom'), 'Não deu certo'],
    [null, 'Não deu certo']
  ])('%#', (err, text) => expect(webhookErrorText(err)).toContain(text))
})
