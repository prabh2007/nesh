package space.guhya.nesh

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

class BootReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent?) {
        val a = intent?.action ?: return
        if (a != Intent.ACTION_BOOT_COMPLETED && a != Intent.ACTION_MY_PACKAGE_REPLACED) return
        if (!Prefs(context).bgAlerts) return
        try {
            context.startForegroundService(Intent(context, KeepAliveService::class.java))
        } catch (e: Exception) {
        }
    }
}
