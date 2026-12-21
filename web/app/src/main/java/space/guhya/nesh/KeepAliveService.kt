package space.guhya.nesh

import android.annotation.SuppressLint
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient

class KeepAliveService : Service() {
    companion object {
        const val ACTION_STOP = "space.guhya.nesh.STOP"

        @Volatile
        var instance: KeepAliveService? = null
    }

    private var lock: PowerManager.WakeLock? = null
    private var watch: WebView? = null
    private val ui = Handler(Looper.getMainLooper())

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onCreate() {
        super.onCreate()
        instance = this
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent != null && intent.action == ACTION_STOP) {
            Prefs(this).bgAlerts = false
            MainActivity.instance?.onKeepAliveStopped()
            ui.post { stopWatcher() }
            stopForeground(STOP_FOREGROUND_REMOVE)
            stopSelf()
            return START_NOT_STICKY
        }
        val n = Notifier.live(this)
        try {
            if (Build.VERSION.SDK_INT >= 34) {
                startForeground(Notifier.LIVE_ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE)
            } else {
                startForeground(Notifier.LIVE_ID, n)
            }
        } catch (e: Exception) {
            stopSelf()
            return START_NOT_STICKY
        }
        val bg = Prefs(this).bgAlerts
        setWatching(bg && !MainActivity.visibleNow)
        return if (bg) START_STICKY else START_NOT_STICKY
    }

    fun setWatching(on: Boolean) {
        ui.post { if (on) startWatcher() else stopWatcher() }
    }

    private fun holdLock() {
        if (lock?.isHeld == true) return
        try {
            val pm = getSystemService(Context.POWER_SERVICE) as PowerManager
            val l = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "nesh:keepalive")
            l.setReferenceCounted(false)
            l.acquire(6 * 60 * 60 * 1000L)
            lock = l
        } catch (e: Exception) {
        }
    }

    private fun dropLock() {
        try {
            lock?.let { if (it.isHeld) it.release() }
        } catch (e: Exception) {
        }
        lock = null
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun startWatcher() {
        if (watch != null) return
        if (!Prefs(this).bgAlerts) return
        try {
            val w = WebView(applicationContext)
            val s = w.settings
            s.javaScriptEnabled = true
            s.domStorageEnabled = true
            s.allowFileAccess = false
            s.allowContentAccess = false
            s.setGeolocationEnabled(false)
            s.cacheMode = WebSettings.LOAD_DEFAULT
            s.mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            s.safeBrowsingEnabled = false
            w.addJavascriptInterface(WatchBridge(this), "NeshWatch")
            w.webViewClient = object : WebViewClient() {
                override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? {
                    val u = request.url
                    return if (u.host == MainActivity.HOST && u.scheme == "https") Assets.serve(assets, u) else null
                }

                override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean = true
            }
            watch = w
            holdLock()
            w.loadUrl(MainActivity.HOME + "watch.html")
        } catch (e: Exception) {
            watch = null
        }
    }

    private fun stopWatcher() {
        dropLock()
        val w = watch ?: return
        watch = null
        try {
            w.stopLoading()
            w.loadUrl("about:blank")
            w.removeJavascriptInterface("NeshWatch")
            w.destroy()
        } catch (e: Exception) {
        }
    }

    fun onHit(n: Int) {
        if (MainActivity.visibleNow) return
        Notifier.messages(this, n)
    }

    fun onIdle() {
        ui.post {
            stopWatcher()
            if (!MainActivity.visibleNow) {
                MainActivity.instance?.onKeepAliveStopped()
                stopForeground(STOP_FOREGROUND_REMOVE)
                stopSelf()
            }
        }
    }

    override fun onTaskRemoved(rootIntent: Intent?) {
        if (Prefs(this).bgAlerts) {

            setWatching(true)
        } else {
            stopSelf()
        }
    }

    override fun onDestroy() {
        instance = null
        stopWatcher()
        dropLock()
        super.onDestroy()
    }
}
