package expo.modules.keepalive

import android.app.PendingIntent
import android.app.Service
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder
import androidx.core.app.NotificationChannelCompat
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.app.ServiceCompat

// Does no work itself: while it runs, Android does not freeze the app's process.
class KeepAliveService : Service() {
  override fun onBind(intent: Intent?): IBinder? = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    val channel = NotificationChannelCompat.Builder(CHANNEL, NotificationManagerCompat.IMPORTANCE_LOW)
      .setName(intent?.getStringExtra(CHANNEL_NAME) ?: CHANNEL)
      .setShowBadge(false)
      .build()
    NotificationManagerCompat.from(this).createNotificationChannel(channel)

    val open = packageManager.getLaunchIntentForPackage(packageName)
    val notification = NotificationCompat.Builder(this, CHANNEL)
      .setSmallIcon(applicationInfo.icon)
      .setContentTitle(intent?.getStringExtra(TITLE))
      .setContentText(intent?.getStringExtra(TEXT))
      .setContentIntent(PendingIntent.getActivity(this, 0, open, PendingIntent.FLAG_IMMUTABLE))
      .setOngoing(true)
      .build()
    val type = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) ServiceInfo.FOREGROUND_SERVICE_TYPE_CONNECTED_DEVICE else 0
    ServiceCompat.startForeground(this, ID, notification, type)
    return START_NOT_STICKY
  }

  // swiping the app away ends the connection, so the notification must go too
  override fun onTaskRemoved(rootIntent: Intent?) = stopSelf()

  companion object {
    const val CHANNEL_NAME = "channelName"
    const val TITLE = "title"
    const val TEXT = "text"
    private const val CHANNEL = "keep-alive"
    private const val ID = 1
  }
}
