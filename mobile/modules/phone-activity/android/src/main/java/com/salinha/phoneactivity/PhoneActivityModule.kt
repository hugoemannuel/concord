package com.salinha.phoneactivity

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * O jogo na tela e a música tocando neste celular, para a atividade da pessoa (docs/adr/0164). Só lê quando o
 * JavaScript pede (features/activity/lib/phoneActivity.ts), e ele só pede com o interruptor ligado e o app vivo.
 */
class PhoneActivityModule : Module() {
  private val context by lazy { checkNotNull(appContext.reactContext).applicationContext }
  private val games by lazy { ForegroundGames(context) }
  private val music = lazy { PlayingMusic(context) { sendEvent(MUSIC_CHANGE) } }

  override fun definition() = ModuleDefinition {
    Name("PhoneActivity")
    Events(MUSIC_CHANGE)

    // O que a pessoa já liberou nas configurações do Android.
    Function("access") { mapOf("games" to games.allowed(), "music" to music.value.allowed()) }

    AsyncFunction("gameEvents") { since: Double, known: List<String> -> games.events(since.toLong(), known.toSet()) }

    AsyncFunction("nowPlaying") { players: List<String> -> music.value.now(players.toSet()) }

    Function("watchMusic") { players: List<String> ->
      music.value.watch(players.toSet())
      Unit
    }

    Function("stopMusic") {
      music.value.stop()
      Unit
    }

    OnDestroy { if (music.isInitialized()) music.value.stop() }
  }

  private companion object {
    const val MUSIC_CHANGE = "onMusicChange"
  }
}
