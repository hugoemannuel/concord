package com.salinha.phoneactivity

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * O jogo na tela deste celular, para a atividade da pessoa (docs/adr/0164). Só lê quando o JavaScript pede
 * (features/activity/lib/phoneActivity.ts), e ele só pede com o interruptor ligado e o app vivo.
 */
class PhoneActivityModule : Module() {
  private val games by lazy { ForegroundGames(checkNotNull(appContext.reactContext).applicationContext) }

  override fun definition() = ModuleDefinition {
    Name("PhoneActivity")

    // A pessoa já liberou o "Acesso ao uso" nas configurações do Android?
    Function("allowed") { games.allowed() }

    AsyncFunction("gameEvents") { since: Double, known: List<String> -> games.events(since.toLong(), known.toSet()) }
  }
}
