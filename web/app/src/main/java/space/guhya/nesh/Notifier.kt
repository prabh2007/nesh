package space.guhya.nesh

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.graphics.drawable.Icon

object Notifier {
    const val CH_MSG = "messages"
    const val CH_LIVE = "connection"
    const val LIVE_ID = 7001
    private const val MSG_ID = 1

    private val lastShown = HashMap<String, Long>()
    private val lastBody = HashMap<String, String>()

    private fun manager(ctx: Context): NotificationManager =
        ctx.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager

    fun ensureChannels(ctx: Context) {
        val nm = manager(ctx)
        val msg = NotificationChannel(CH_MSG, "Messages", NotificationManager.IMPORTANCE_HIGH)
        msg.description = "Alerts when a new message arrives. They never show the sender or the text."
        msg.lockscreenVisibility = Notification.VISIBILITY_PRIVATE
        msg.setShowBadge(true)
        nm.createNotificationChannel(msg)
        val live = NotificationChannel(CH_LIVE, "Staying connected", NotificationManager.IMPORTANCE_LOW)
        live.description = "Shown while Nesh listens for new messages in the background."
        live.setShowBadge(false)
        live.lockscreenVisibility = Notification.VISIBILITY_SECRET
        nm.createNotificationChannel(live)
    }

    private fun openApp(ctx: Context): PendingIntent {
        val i = Intent(ctx, MainActivity::class.java)
        i.addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP)
        return PendingIntent.getActivity(ctx, 0, i, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
    }

    @Synchronized
    fun message(ctx: Context, title: String, body: String, tag: String) {
        val t = if (tag.isBlank()) "nesh" else tag
        val b = if (body.isBlank()) "New message" else body
        val now = System.currentTimeMillis()
        val prev = lastShown[t] ?: 0L
        if (now - prev < 1500L && lastBody[t] == b) return
        lastShown[t] = now
        lastBody[t] = b
        ensureChannels(ctx)
        val n = Notification.Builder(ctx, CH_MSG)
            .setSmallIcon(R.drawable.ic_stat_nesh)
            .setContentTitle(if (title.isBlank()) "Nesh" else title)
            .setContentText(b)
            .setCategory(Notification.CATEGORY_MESSAGE)
            .setVisibility(Notification.VISIBILITY_PRIVATE)
            .setAutoCancel(true)
            .setContentIntent(openApp(ctx))
            .build()
        manager(ctx).notify(t, MSG_ID, n)
    }

    fun messages(ctx: Context, n: Int) {
        message(ctx, "Nesh", if (n <= 1) "New message" else "$n new messages", "nesh")
    }

    fun live(ctx: Context): Notification {
        ensureChannels(ctx)
        val stop = Intent(ctx, KeepAliveService::class.java)
        stop.action = KeepAliveService.ACTION_STOP
        val stopPi = PendingIntent.getService(ctx, 1, stop, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        val action = Notification.Action.Builder(Icon.createWithResource(ctx, R.drawable.ic_stat_nesh), "Turn off", stopPi).build()
        return Notification.Builder(ctx, CH_LIVE)
            .setSmallIcon(R.drawable.ic_stat_nesh)
            .setContentTitle("Nesh is on standby")
            .setContentText("Listening for new messages")
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setCategory(Notification.CATEGORY_SERVICE)
            .setVisibility(Notification.VISIBILITY_SECRET)
            .setContentIntent(openApp(ctx))
            .addAction(action)
            .build()
    }

    fun clearMessages(ctx: Context) {
        try {
            val nm = manager(ctx)
            for (a in nm.activeNotifications) if (a.id == MSG_ID) nm.cancel(a.tag, a.id)
        } catch (e: Exception) {
        }
    }

    fun cancelAll(ctx: Context) {
        manager(ctx).cancelAll()
    }
}
