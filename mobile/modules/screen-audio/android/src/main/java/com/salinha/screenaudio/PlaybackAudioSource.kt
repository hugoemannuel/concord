package com.salinha.screenaudio

import android.annotation.SuppressLint
import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioPlaybackCaptureConfiguration
import android.media.AudioRecord
import android.media.projection.MediaProjection
import android.os.Build
import android.os.Process
import android.util.Log
import androidx.annotation.RequiresApi
import livekit.org.webrtc.audio.JavaAudioDeviceModule
import java.nio.ByteBuffer

/**
 * O som que o aparelho está tocando (filme, jogo, música), entregue ao WebRTC no lugar do microfone. Usa a mesma
 * permissão da captura de tela. As vozes da chamada (uso "comunicação") o Android não deixa capturar, e o som da
 * própria Salinha fica de fora: quem assiste já o ouve no aparelho dele.
 */
internal class PlaybackAudioSource : JavaAudioDeviceModule.AudioBufferCallback {
  @Volatile private var record: AudioRecord? = null

  /** Prepara a captura; false se o Android não deixou (versão antiga, sem microfone liberado, permissão encerrada). */
  fun start(projection: MediaProjection): Boolean {
    stop()
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) return false
    record = try {
      createRecord(projection)
    } catch (e: Exception) {
      Log.w(TAG, "captura do som do aparelho indisponível", e)
      null
    }
    return record != null
  }

  @Synchronized
  fun stop() {
    val old = record ?: return
    record = null
    old.release()
  }

  /**
   * Chamado em laço pela thread de captura do WebRTC, com `buffer` zerado e do tamanho de 10 ms. Sem microfone é esta
   * função que dá o ritmo: a leitura espera os 10 ms; sem leitura, a pausa evita girar em falso.
   */
  override fun onBuffer(buffer: ByteBuffer, audioFormat: Int, channelCount: Int, sampleRate: Int, bytesRead: Int, captureTimeNs: Long): Long {
    if (!fill(buffer)) Thread.sleep(FRAME_MS)
    return captureTimeNs
  }

  private fun fill(buffer: ByteBuffer): Boolean {
    val current = record ?: return false
    return try {
      // Só começa a gravar quando o WebRTC pede: assim não acumula som velho (atraso) antes de publicar.
      if (current.recordingState != AudioRecord.RECORDSTATE_RECORDING) current.startRecording()
      current.read(buffer, buffer.capacity()) == buffer.capacity()
    } catch (e: IllegalStateException) {
      // Liberado no meio da leitura (parou de transmitir).
      false
    }
  }

  // RECORD_AUDIO: a chamada só começa depois de pedir o microfone; negado, o build() lança e a tela vai sem som.
  @SuppressLint("MissingPermission")
  @RequiresApi(Build.VERSION_CODES.Q)
  private fun createRecord(projection: MediaProjection): AudioRecord {
    val capture = AudioPlaybackCaptureConfiguration.Builder(projection)
      .addMatchingUsage(AudioAttributes.USAGE_MEDIA)
      .addMatchingUsage(AudioAttributes.USAGE_GAME)
      .addMatchingUsage(AudioAttributes.USAGE_UNKNOWN)
      .excludeUid(Process.myUid())
      .build()
    val format = AudioFormat.Builder()
      .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
      .setSampleRate(SAMPLE_RATE)
      .setChannelMask(AudioFormat.CHANNEL_IN_STEREO)
      .build()
    val min = AudioRecord.getMinBufferSize(SAMPLE_RATE, AudioFormat.CHANNEL_IN_STEREO, AudioFormat.ENCODING_PCM_16BIT)
    return AudioRecord.Builder()
      .setAudioFormat(format)
      .setBufferSizeInBytes(maxOf(min * 2, BUFFER_BYTES))
      .setAudioPlaybackCaptureConfig(capture)
      .build()
  }

  companion object {
    const val SAMPLE_RATE = 48_000
    private const val TAG = "ScreenAudio"
    private const val FRAME_MS = 10L
    /** 40 ms em estéreo de 16 bits. */
    private const val BUFFER_BYTES = SAMPLE_RATE / 25 * 4
  }
}
