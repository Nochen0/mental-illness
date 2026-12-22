package expo.modules.keepalive

import android.content.Intent
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class KeepAliveModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("KeepAlive")

    Function("start") { channelName: String, title: String, text: String ->
      val context = appContext.reactContext ?: return@Function false
      val intent = Intent(context, KeepAliveService::class.java)
        .putExtra(KeepAliveService.CHANNEL_NAME, channelName)
        .putExtra(KeepAliveService.TITLE, title)
        .putExtra(KeepAliveService.TEXT, text)
      // not startForegroundService: stopping one before it reaches startForeground crashes the app
      runCatching { context.startService(intent) }.isSuccess
    }

    Function("stop") {
      appContext.reactContext?.let { it.stopService(Intent(it, KeepAliveService::class.java)) }
      Unit
    }
  }
}
