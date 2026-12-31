package com.salinha.phoneactivity

import android.app.AppOpsManager
import android.app.usage.UsageEvents
import android.app.usage.UsageStatsManager
import android.content.Context
import android.content.pm.ApplicationInfo
import android.content.pm.PackageManager
import android.os.Build
import android.os.Process

/**
 * Quando um jogo entrou e saiu da tela, pelo "Acesso ao uso". App que não é jogo é descartado aqui: nem o nome dele
 * chega ao JavaScript.
 */
internal class ForegroundGames(private val context: Context) {
  private val packages: PackageManager = context.packageManager

  // As duas conferências aparecem como obsoletas no SDK 37.
  @Suppress("DEPRECATION")
  fun allowed(): Boolean {
    val ops = context.getSystemService(Context.APP_OPS_SERVICE) as AppOpsManager
    val op = AppOpsManager.OPSTR_GET_USAGE_STATS
    val mode = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
      ops.unsafeCheckOpNoThrow(op, Process.myUid(), context.packageName)
    } else {
      ops.checkOpNoThrow(op, Process.myUid(), context.packageName)
    }
    return mode == AppOpsManager.MODE_ALLOWED
  }

  /** Entradas e saídas de jogos desde `since` (Unix em ms), na ordem em que aconteceram. */
  fun events(since: Long, known: Set<String>): List<Map<String, Any>> {
    if (!allowed()) return emptyList()
    val usage = context.getSystemService(Context.USAGE_STATS_SERVICE) as UsageStatsManager
    // null com o aparelho ainda bloqueado depois de ligar.
    val events = usage.queryEvents(since, System.currentTimeMillis()) ?: return emptyList()
    val labels = HashMap<String, String?>()
    val found = ArrayList<Map<String, Any>>()
    val event = UsageEvents.Event()
    while (events.getNextEvent(event)) {
      val open = opened(event.eventType) ?: continue
      val app = event.packageName ?: continue
      val label = labels.getOrPut(app) { gameLabel(app, known) } ?: continue
      found.add(mapOf("app" to app, "label" to label, "screen" to event.className.orEmpty(), "at" to event.timeStamp.toDouble(), "open" to open))
    }
    return found
  }

  /** true = a tela abriu; false = saiu; null = outro tipo de evento. */
  private fun opened(type: Int): Boolean? = when (type) {
    UsageEvents.Event.ACTIVITY_RESUMED -> true
    UsageEvents.Event.ACTIVITY_PAUSED, UsageEvents.Event.ACTIVITY_STOPPED, ACTIVITY_DESTROYED -> false
    else -> null
  }

  /** O nome do jogo; null se não é jogo (nem do catálogo, nem declarado como jogo por quem o fez). */
  private fun gameLabel(app: String, known: Set<String>): String? {
    val info = try {
      packages.getApplicationInfo(app, 0)
    } catch (_: PackageManager.NameNotFoundException) {
      return null
    }
    return if (app in known || isGame(info)) packages.getApplicationLabel(info).toString() else null
  }

  @Suppress("DEPRECATION")
  private fun isGame(info: ApplicationInfo): Boolean =
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && info.category != ApplicationInfo.CATEGORY_UNDEFINED) {
      info.category == ApplicationInfo.CATEGORY_GAME
    } else {
      info.flags and ApplicationInfo.FLAG_IS_GAME != 0
    }

  private companion object {
    /** UsageEvents.Event.ACTIVITY_DESTROYED (24): existe no Android, mas fora da API pública. */
    const val ACTIVITY_DESTROYED = 24
  }
}
