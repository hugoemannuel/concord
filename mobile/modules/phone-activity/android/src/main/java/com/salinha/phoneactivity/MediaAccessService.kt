package com.salinha.phoneactivity

import android.service.notification.NotificationListenerService

/**
 * Existe só porque o Android exige um serviço destes para liberar a leitura da música tocando (docs/adr/0164).
 * Não lê, não guarda e não repassa notificação: nenhum método de notificação é usado, o manifest recusa todos os
 * tipos e, se o Android ligar o serviço, ele se desliga na hora. O acesso concedido continua valendo desligado.
 */
class MediaAccessService : NotificationListenerService() {
  override fun onListenerConnected() = requestUnbind()
}
