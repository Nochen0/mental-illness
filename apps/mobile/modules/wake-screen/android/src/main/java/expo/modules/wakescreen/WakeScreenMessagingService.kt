package expo.modules.wakescreen

import android.app.NotificationManager
import android.os.PowerManager
import com.google.firebase.messaging.RemoteMessage
import expo.modules.notifications.service.ExpoFirebaseMessagingService

// Native, because a push reaches a closed app without starting any JavaScript.
class WakeScreenMessagingService : ExpoFirebaseMessagingService() {
  override fun onMessageReceived(remoteMessage: RemoteMessage) {
    // first, so the screen is on when the notification arrives
    remoteMessage.data["channelId"]?.takeIf { it in WAKING_CHANNELS }?.let(::wakeScreen)
    super.onMessageReceived(remoteMessage)
  }

  private fun wakeScreen(channelId: String) {
    val power = getSystemService(PowerManager::class.java)
    val notifications = getSystemService(NotificationManager::class.java)
    if (power.isInteractive) return
    // a screen lighting up for a muted or hidden notification would be a surprise
    if (!notifications.areNotificationsEnabled()) return
    if (notifications.currentInterruptionFilter != NotificationManager.INTERRUPTION_FILTER_ALL) return
    val channel = notifications.getNotificationChannel(channelId) ?: return
    if (channel.importance < NotificationManager.IMPORTANCE_HIGH) return

    // deprecated, but the other ways to turn the screen on need an activity
    @Suppress("DEPRECATION")
    val flags = PowerManager.SCREEN_BRIGHT_WAKE_LOCK or PowerManager.ACQUIRE_CAUSES_WAKEUP or PowerManager.ON_AFTER_RELEASE
    power.newWakeLock(flags, "mentalillness:wake-screen").acquire(AWAKE_MS)
  }

  private companion object {
    // channel ids from src/alerts/push.ts
    val WAKING_CHANNELS = setOf("match-found", "match-started")
    // about as long as a ready check
    const val AWAKE_MS = 10_000L
  }
}
