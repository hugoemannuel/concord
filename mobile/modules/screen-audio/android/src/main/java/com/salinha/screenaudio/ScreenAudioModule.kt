package com.salinha.screenaudio

import android.content.Context
import com.facebook.react.bridge.ReactContext
import com.oney.WebRTCModule.ScreenAudioBridge
import com.oney.WebRTCModule.WebRTCModule
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import livekit.org.webrtc.PeerConnectionFactory
import livekit.org.webrtc.SoftwareVideoDecoderFactory
import livekit.org.webrtc.SoftwareVideoEncoderFactory
import livekit.org.webrtc.audio.JavaAudioDeviceModule

/**
 * Som da transmissão de tela (docs/adr/0122). Uma fábrica do WebRTC só captura de um lugar, e a da chamada é do
 * microfone: esta é uma segunda, alimentada pelo som do aparelho. O JS (features/call/lib/livekitScreenAudio.ts)
 * abre a conexão e publica a faixa.
 */
class ScreenAudioModule : Module() {
  private val source = PlaybackAudioSource()
  private var factory: PeerConnectionFactory? = null

  override fun definition() = ModuleDefinition {
    Name("ScreenAudio")

    // Id da faixa de áudio pronta para publicar, ou null se este aparelho não deixa capturar.
    AsyncFunction("start") { videoTrackId: String ->
      ScreenAudioBridge.onWebRtcThread {
        val module = webRtc()
        val projection = ScreenAudioBridge.projectionOf(module, videoTrackId)
        if (projection == null || !source.start(projection)) null
        else ScreenAudioBridge.createTrack(module, screenFactory())
      }
    }

    Function("stop") { source.stop() }

    Function("useScreenFactory") { on: Boolean ->
      ScreenAudioBridge.onWebRtcThread { ScreenAudioBridge.useFactory(webRtc(), if (on) screenFactory() else null) }
    }

    OnDestroy { source.stop() }
  }

  private fun webRtc(): WebRTCModule =
    checkNotNull((appContext.reactContext as? ReactContext)?.getNativeModule(WebRTCModule::class.java)) { "WebRTC indisponível" }

  /** Criada no primeiro uso e mantida: descartar exigiria esperar as conexões dela fecharem. */
  private fun screenFactory(): PeerConnectionFactory =
    factory ?: createFactory(checkNotNull(appContext.reactContext).applicationContext).also { factory = it }

  private fun createFactory(context: Context): PeerConnectionFactory {
    val audio = JavaAudioDeviceModule.builder(context)
      .setInputSampleRate(PlaybackAudioSource.SAMPLE_RATE)
      .setUseStereoInput(true)
      .setUseHardwareAcousticEchoCanceler(false)
      .setUseHardwareNoiseSuppressor(false)
      .setAudioBufferCallback(source)
      .createAudioDeviceModule()
    // Não abre o microfone: o que entra é só o que o `source` escreve.
    audio.setAudioRecordEnabled(false)
    val created = PeerConnectionFactory.builder()
      .setAudioDeviceModule(audio)
      .setVideoEncoderFactory(SoftwareVideoEncoderFactory())
      .setVideoDecoderFactory(SoftwareVideoDecoderFactory())
      .createPeerConnectionFactory()
    // A fábrica passou a ser a dona do módulo de áudio (o mesmo que o WebRTCModule faz).
    audio.release()
    return created
  }
}
