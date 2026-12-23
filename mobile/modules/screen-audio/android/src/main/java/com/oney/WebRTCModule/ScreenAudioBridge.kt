package com.oney.WebRTCModule

import android.media.projection.MediaProjection
import livekit.org.webrtc.MediaConstraints
import livekit.org.webrtc.PeerConnectionFactory
import livekit.org.webrtc.ScreenCapturerAndroid
import java.util.UUID

/**
 * O pouco do @livekit/react-native-webrtc que o som da tela precisa e a biblioteca não expõe. Fica no pacote dela
 * (como o próprio LiveKit faz com o WebRTC) para usar os campos de pacote; subir a biblioteca para a 150.2, que
 * renomeia o pacote, quebra a compilação aqui de propósito. Tudo roda na thread do WebRTC da biblioteca.
 */
object ScreenAudioBridge {
  private var mainFactory: PeerConnectionFactory? = null

  fun <T> onWebRtcThread(block: () -> T): T = ThreadUtils.submitToExecutor(java.util.concurrent.Callable { block() }).get()

  /**
   * Com `screen`, as conexões criadas a partir de agora nascem na fábrica dela; com null, voltam à da chamada. O JS
   * liga e desliga em volta de um único `new RTCPeerConnection` (síncrono), então nada mais passa no meio.
   */
  fun useFactory(module: WebRTCModule, screen: PeerConnectionFactory?) {
    if (screen != null) {
      if (mainFactory == null) mainFactory = module.mFactory
      module.mFactory = screen
    } else {
      mainFactory?.let { module.mFactory = it }
      mainFactory = null
    }
  }

  /** Cria a faixa do som da tela na fábrica dela e a registra como as outras faixas locais. Devolve o id. */
  fun createTrack(module: WebRTCModule, factory: PeerConnectionFactory): String {
    val source = factory.createAudioSource(rawAudio())
    val track = factory.createAudioTrack(UUID.randomUUID().toString(), source)
    module.registerTrack(track, source)
    return track.id()
  }

  /**
   * A permissão de captura da transmissão de tela em andamento (o Android só dá uma por pedido). Se a captura não
   * começou, tenta de novo: a biblioteca a inicia sem esperar o serviço em primeiro plano que o Android exige e
   * ignora o erro, e a transmissão ficava "no ar" sem imagem (da segunda vez em diante, na mesma sessão).
   */
  fun projectionOf(module: WebRTCModule, videoTrackId: String): MediaProjection? {
    val controller = controllerOf(module, videoTrackId) ?: return null
    val capturer = controller.videoCapturer as? ScreenCapturerAndroid ?: return null
    if (capturer.mediaProjection == null) controller.startCapture()
    return capturer.mediaProjection
  }

  private fun controllerOf(module: WebRTCModule, videoTrackId: String): AbstractVideoCaptureController? {
    val media = field(module, "getUserMediaImpl") ?: return null
    val track = (field(media, "tracks") as? Map<*, *>)?.get(videoTrackId) ?: return null
    return field(track, "videoCaptureController") as? AbstractVideoCaptureController
  }

  private fun field(owner: Any, name: String): Any? =
    owner.javaClass.getDeclaredField(name).apply { isAccessible = true }.get(owner)

  /** Sem o tratamento de voz: supressão de ruído e ganho automático estragam música e filme. */
  private fun rawAudio() = MediaConstraints().apply {
    listOf("googEchoCancellation", "googAutoGainControl", "googNoiseSuppression", "googHighpassFilter")
      .forEach { mandatory.add(MediaConstraints.KeyValuePair(it, "false")) }
  }
}
