import * as Notifications from 'expo-notifications'
import { registerReplyCategory } from './replyCategory'

describe('registerReplyCategory', () => {
  it('registra o botão Responder com a caixa de texto, sem abrir o app', async () => {
    await registerReplyCategory()
    expect(Notifications.setNotificationCategoryAsync).toHaveBeenCalledWith('message_reply', [
      {
        identifier: 'reply',
        buttonTitle: 'Responder',
        textInput: { submitButtonTitle: 'Responder', placeholder: 'Mensagem' },
        options: { opensAppToForeground: false }
      }
    ])
  })
})
