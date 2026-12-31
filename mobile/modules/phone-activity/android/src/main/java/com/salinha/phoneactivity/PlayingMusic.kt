package com.salinha.phoneactivity

import android.content.ComponentName
import android.content.Context
import android.media.MediaMetadata
import android.media.session.MediaController
import android.media.session.MediaSessionManager
import android.media.session.PlaybackState
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import androidx.core.app.NotificationManagerCompat

/**
 * A música tocando, pelas sessões de mídia do Android (as mesmas do controle na tela de bloqueio). Só olha os
 * players pedidos: a mídia de outro app (vídeo, áudio de conversa) nem é lida.
 */
internal class PlayingMusic(private val context: Context, private val onChange: () -> Unit) {
  private val manager = context.getSystemService(Context.MEDIA_SESSION_SERVICE) as MediaSessionManager
  private val access = ComponentName(context, MediaAccessService::class.java)
  private val main = Handler(Looper.getMainLooper())
  private var players: Set<String> = emptySet()
  private var watched: List<MediaController> = emptyList()
  private var watching = false

  private val notify = Runnable { onChange() }
  private val sessionsChanged = MediaSessionManager.OnActiveSessionsChangedListener {
    follow()
    changed()
  }
  private val callback = object : MediaController.Callback() {
    override fun onPlaybackStateChanged(state: PlaybackState?) = changed()
    override fun onMetadataChanged(metadata: MediaMetadata?) = changed()
    override fun onSessionDestroyed() = changed()
  }

  fun allowed(): Boolean = context.packageName in NotificationManagerCompat.getEnabledListenerPackages(context)

  /** O que cada player tem agora. */
  fun now(wanted: Set<String>): List<Map<String, Any>> = sessions(wanted).mapNotNull { describe(it) }

  /** Avisa (`onChange`) quando a faixa, a pausa ou o player mudam. Sem o acesso, não faz nada. */
  fun watch(wanted: Set<String>) = main.post {
    unfollow()
    players = wanted
    if (!allowed()) return@post
    try {
      if (!watching) manager.addOnActiveSessionsChangedListener(sessionsChanged, access, main)
      watching = true
      follow()
    } catch (_: SecurityException) {
      // O acesso foi tirado entre a conferência e o uso.
    }
  }

  fun stop() = main.post {
    if (watching) manager.removeOnActiveSessionsChangedListener(sessionsChanged)
    watching = false
    unfollow()
    main.removeCallbacks(notify)
  }

  private fun follow() {
    unfollow()
    watched = sessions(players).onEach { it.registerCallback(callback, main) }
  }

  private fun unfollow() {
    watched.forEach { it.unregisterCallback(callback) }
    watched = emptyList()
  }

  /** Uma troca de faixa dispara vários avisos seguidos: vira um só. */
  private fun changed() {
    main.removeCallbacks(notify)
    main.postDelayed(notify, SETTLE_MS)
  }

  private fun sessions(wanted: Set<String>): List<MediaController> = try {
    if (allowed()) manager.getActiveSessions(access).filter { it.packageName in wanted } else emptyList()
  } catch (_: SecurityException) {
    emptyList()
  }

  private fun describe(session: MediaController): Map<String, Any>? {
    val data = session.metadata ?: return null
    val state = session.playbackState ?: return null
    return mapOf(
      "app" to session.packageName,
      "title" to data.text(MediaMetadata.METADATA_KEY_TITLE, MediaMetadata.METADATA_KEY_DISPLAY_TITLE),
      "artist" to data.text(MediaMetadata.METADATA_KEY_ARTIST, MediaMetadata.METADATA_KEY_ALBUM_ARTIST),
      "album" to data.text(MediaMetadata.METADATA_KEY_ALBUM),
      "playing" to (state.state == PlaybackState.STATE_PLAYING),
      "positionMs" to position(state).toDouble(),
      "durationMs" to data.getLong(MediaMetadata.METADATA_KEY_DURATION).toDouble()
    )
  }

  private fun MediaMetadata.text(vararg keys: String): String =
    keys.firstNotNullOfOrNull { key -> getText(key)?.toString()?.takeIf { it.isNotBlank() } }.orEmpty()

  /** O player informa a posição de vez em quando: soma o que tocou desde então. -1 = ele não informa. */
  private fun position(state: PlaybackState): Long {
    if (state.position < 0) return -1
    if (state.state != PlaybackState.STATE_PLAYING || state.lastPositionUpdateTime <= 0) return state.position
    val passed = SystemClock.elapsedRealtime() - state.lastPositionUpdateTime
    return state.position + (passed * state.playbackSpeed).toLong()
  }

  private companion object {
    const val SETTLE_MS = 400L
  }
}
