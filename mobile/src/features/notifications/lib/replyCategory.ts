import * as Notifications from 'expo-notifications'
import { REPLY_ACTION, REPLY_CATEGORY, REPLY_TEXTS } from './quickReply'

/** Botão Responder com caixa de texto; não abre o app (a resposta sai em segundo plano, ADR 0091). */
export async function registerReplyCategory(): Promise<void> {
  await Notifications.setNotificationCategoryAsync(REPLY_CATEGORY, [
    {
      identifier: REPLY_ACTION,
      buttonTitle: REPLY_TEXTS.button,
      textInput: { submitButtonTitle: REPLY_TEXTS.button, placeholder: REPLY_TEXTS.placeholder },
      options: { opensAppToForeground: false }
    }
  ])
}
