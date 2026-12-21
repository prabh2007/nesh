package space.guhya.nesh

import android.app.ActivityManager
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.hardware.display.DisplayManager
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.os.BatteryManager
import android.os.Build
import android.os.Debug
import android.os.Handler
import android.os.Looper
import android.os.PowerManager
import android.os.Process
import android.os.StatFs
import android.os.SystemClock
import android.view.Display
import android.webkit.WebView
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.util.concurrent.atomic.AtomicLong

object PrabhLab {
    private const val STORE = "prabh_lab"
    private const val CRASH_FILE = "prabh_crash.log"
    private const val MAX_CRASHES = 5
    private const val MAX_STALLS = 12

    @Volatile
    private var started = false
    private val stalls = ArrayList<LongArray>()
    private val ack = AtomicLong(0L)

    @Volatile
    private var renderGone = 0

    @Volatile
    private var trimCount = 0

    @Volatile
    private var worstTrim = 0

    fun start(c: Context) {
        if (started) return
        started = true
        val app = c.applicationContext
        val sp = app.getSharedPreferences(STORE, Context.MODE_PRIVATE)
        renderGone = sp.getInt("renderGone", 0)
        installCrashCatcher(app)
        startWatchdog()
    }

    private fun installCrashCatcher(app: Context) {
        val prev = Thread.getDefaultUncaughtExceptionHandler()
        Thread.setDefaultUncaughtExceptionHandler { t, e ->
            try {
                val f = File(app.filesDir, CRASH_FILE)
                val old = if (f.exists()) f.readLines().takeLast(MAX_CRASHES - 1) else emptyList()
                val frames = e.stackTrace.filter { it.className.startsWith("space.guhya") }.take(4)
                    .joinToString(" < ") { it.className.substringAfterLast('.') + "." + it.methodName + ":" + it.lineNumber }
                val msg = (e.message ?: "").replace(Regex("[\\r\\n|]+"), " ").take(120)
                val line = listOf(System.currentTimeMillis().toString(), t.name, e.javaClass.simpleName, msg, frames).joinToString("|")
                f.writeText((old + line).joinToString("\n") + "\n")
            } catch (x: Throwable) {
            }
            prev?.uncaughtException(t, e)
        }
    }

    private fun startWatchdog() {
        val h = Handler(Looper.getMainLooper())
        val th = Thread {
            while (true) {
                try {
                    ack.set(0L)
                    val t0 = SystemClock.uptimeMillis()
                    h.post { ack.set(SystemClock.uptimeMillis()) }
                    Thread.sleep(700)
                    if (ack.get() == 0L) {
                        while (ack.get() == 0L && SystemClock.uptimeMillis() - t0 < 30000L) Thread.sleep(100)
                        val d = SystemClock.uptimeMillis() - t0
                        if (MainActivity.visibleNow && d < 30000L) note(d)
                    }
                    Thread.sleep(300)
                } catch (e: InterruptedException) {
                    return@Thread
                } catch (e: Throwable) {
                }
            }
        }
        th.name = "prabh-watchdog"
        th.isDaemon = true
        th.start()
    }

    private fun note(ms: Long) {
        synchronized(stalls) {
            stalls.add(longArrayOf(System.currentTimeMillis(), ms))
            while (stalls.size > MAX_STALLS) stalls.removeAt(0)
        }
    }

    fun rendererGone(c: Context) {
        renderGone++
        try {
            c.applicationContext.getSharedPreferences(STORE, Context.MODE_PRIVATE).edit().putInt("renderGone", renderGone).apply()
        } catch (e: Throwable) {
        }
    }

    fun trim(level: Int) {
        if (level >= 10) {
            trimCount++
            if (level > worstTrim) worstTrim = level
        }
    }

    fun clear(c: Context) {
        synchronized(stalls) { stalls.clear() }
        trimCount = 0
        worstTrim = 0
        renderGone = 0
        try {
            File(c.filesDir, CRASH_FILE).delete()
            c.getSharedPreferences(STORE, Context.MODE_PRIVATE).edit().clear().apply()
        } catch (e: Throwable) {
        }
    }

    fun report(c: Context): String {
        val o = JSONObject()
        try {
            o.put("app", app(c))
            o.put("device", device(c))
            o.put("memory", memory(c))
            o.put("storage", storage(c))
            o.put("power", power(c))
            o.put("display", display(c))
            o.put("net", net(c))
            o.put("perm", perm(c))
            o.put("health", health(c))
        } catch (e: Throwable) {
        }
        return o.toString()
    }

    private fun app(c: Context): JSONObject {
        val o = JSONObject()
        var vn = ""
        var vc = 0L
        try {
            val pi = c.packageManager.getPackageInfo(c.packageName, 0)
            vn = pi.versionName ?: ""
            vc = pi.longVersionCode
        } catch (e: Throwable) {
        }
        o.put("version", vn)
        o.put("code", vc)
        o.put("pkg", c.packageName)
        o.put("debuggable", (c.applicationInfo.flags and android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE) != 0)
        o.put("uptime", ((SystemClock.elapsedRealtime() - Process.getStartElapsedRealtime()) / 1000L))
        o.put("target", c.applicationInfo.targetSdkVersion)
        try {
            val wv = WebView.getCurrentWebViewPackage()
            if (wv != null) {
                o.put("webview", wv.versionName ?: "")
                o.put("webviewPkg", wv.packageName ?: "")
            }
        } catch (e: Throwable) {
        }
        return o
    }

    private fun device(c: Context): JSONObject {
        val o = JSONObject()
        o.put("brand", Build.MANUFACTURER ?: "")
        o.put("model", Build.MODEL ?: "")
        o.put("sdk", Build.VERSION.SDK_INT)
        o.put("android", Build.VERSION.RELEASE ?: "")
        o.put("patch", Build.VERSION.SECURITY_PATCH ?: "")
        o.put("abi", (Build.SUPPORTED_ABIS.firstOrNull() ?: ""))
        o.put("cores", Runtime.getRuntime().availableProcessors())
        return o
    }

    private fun memory(c: Context): JSONObject {
        val o = JSONObject()
        try {
            val am = c.getSystemService(Context.ACTIVITY_SERVICE) as ActivityManager
            val mi = ActivityManager.MemoryInfo()
            am.getMemoryInfo(mi)
            o.put("total", mi.totalMem)
            o.put("avail", mi.availMem)
            o.put("low", mi.lowMemory)
            o.put("threshold", mi.threshold)
            o.put("lowRam", am.isLowRamDevice)
            o.put("heapLimitMb", am.memoryClass)
        } catch (e: Throwable) {
        }
        val rt = Runtime.getRuntime()
        o.put("heapUsed", rt.totalMemory() - rt.freeMemory())
        o.put("heapMax", rt.maxMemory())
        o.put("native", Debug.getNativeHeapAllocatedSize())
        o.put("trims", trimCount)
        o.put("worstTrim", worstTrim)
        return o
    }

    private fun storage(c: Context): JSONObject {
        val o = JSONObject()
        try {
            val st = StatFs(c.filesDir.absolutePath)
            o.put("free", st.availableBytes)
            o.put("total", st.totalBytes)
        } catch (e: Throwable) {
        }
        return o
    }

    private fun power(c: Context): JSONObject {
        val o = JSONObject()
        try {
            val i: Intent? = c.registerReceiver(null, IntentFilter(Intent.ACTION_BATTERY_CHANGED))
            if (i != null) {
                val lv = i.getIntExtra(BatteryManager.EXTRA_LEVEL, -1)
                val sc = i.getIntExtra(BatteryManager.EXTRA_SCALE, 100)
                o.put("level", if (lv >= 0 && sc > 0) lv * 100 / sc else -1)
                val stt = i.getIntExtra(BatteryManager.EXTRA_STATUS, -1)
                o.put("charging", stt == BatteryManager.BATTERY_STATUS_CHARGING || stt == BatteryManager.BATTERY_STATUS_FULL)
                o.put("temp", i.getIntExtra(BatteryManager.EXTRA_TEMPERATURE, 0) / 10.0)
                o.put("health", i.getIntExtra(BatteryManager.EXTRA_HEALTH, 0))
            }
        } catch (e: Throwable) {
        }
        try {
            val pm = c.getSystemService(Context.POWER_SERVICE) as PowerManager
            o.put("saver", pm.isPowerSaveMode)
            o.put("thermal", pm.currentThermalStatus)
            o.put("batteryFree", pm.isIgnoringBatteryOptimizations(c.packageName))
        } catch (e: Throwable) {
        }
        return o
    }

    private fun display(c: Context): JSONObject {
        val o = JSONObject()
        val dm = c.resources.displayMetrics
        val cf = c.resources.configuration
        o.put("wPx", dm.widthPixels)
        o.put("hPx", dm.heightPixels)
        o.put("wDp", cf.screenWidthDp)
        o.put("hDp", cf.screenHeightDp)
        o.put("swDp", cf.smallestScreenWidthDp)
        o.put("density", dm.density.toDouble())
        o.put("dpi", dm.densityDpi)
        o.put("font", cf.fontScale.toDouble())
        o.put("land", cf.orientation == android.content.res.Configuration.ORIENTATION_LANDSCAPE)
        try {
            val d = (c.getSystemService(Context.DISPLAY_SERVICE) as DisplayManager).getDisplay(Display.DEFAULT_DISPLAY)
            if (d != null) o.put("hz", d.refreshRate.toDouble())
        } catch (e: Throwable) {
        }
        return o
    }

    private fun net(c: Context): JSONObject {
        val o = JSONObject()
        try {
            val cm = c.getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager
            val n = cm.activeNetwork
            val cap = if (n != null) cm.getNetworkCapabilities(n) else null
            o.put("online", cap != null)
            if (cap != null) {
                o.put("wifi", cap.hasTransport(NetworkCapabilities.TRANSPORT_WIFI))
                o.put("cell", cap.hasTransport(NetworkCapabilities.TRANSPORT_CELLULAR))
                o.put("vpn", cap.hasTransport(NetworkCapabilities.TRANSPORT_VPN))
                o.put("validated", cap.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED))
                o.put("metered", !cap.hasCapability(NetworkCapabilities.NET_CAPABILITY_NOT_METERED))
                o.put("down", cap.linkDownstreamBandwidthKbps)
            }
        } catch (e: Throwable) {
        }
        return o
    }

    private fun perm(c: Context): JSONObject {
        val o = JSONObject()
        fun g(p: String) = c.checkSelfPermission(p) == PackageManager.PERMISSION_GRANTED
        o.put("camera", g(android.Manifest.permission.CAMERA))
        o.put("mic", g(android.Manifest.permission.RECORD_AUDIO))
        o.put("loc", g(android.Manifest.permission.ACCESS_COARSE_LOCATION))
        o.put("notif", if (Build.VERSION.SDK_INT >= 33) g(android.Manifest.permission.POST_NOTIFICATIONS) else true)
        return o
    }

    private fun health(c: Context): JSONObject {
        val o = JSONObject()
        val sa = JSONArray()
        var worst = 0L
        synchronized(stalls) {
            for (s in stalls) {
                val x = JSONArray()
                x.put(s[0])
                x.put(s[1])
                sa.put(x)
                if (s[1] > worst) worst = s[1]
            }
        }
        o.put("stalls", sa)
        o.put("worstStall", worst)
        o.put("renderGone", renderGone)
        val ca = JSONArray()
        try {
            val f = File(c.filesDir, CRASH_FILE)
            if (f.exists()) {
                for (l in f.readLines()) {
                    val p = l.split("|")
                    if (p.size >= 3) {
                        val x = JSONObject()
                        x.put("t", p[0].toLongOrNull() ?: 0L)
                        x.put("thread", p[1])
                        x.put("type", p[2])
                        x.put("msg", p.getOrElse(3) { "" })
                        x.put("at", p.getOrElse(4) { "" })
                        ca.put(x)
                    }
                }
            }
        } catch (e: Throwable) {
        }
        o.put("crashes", ca)
        return o
    }
}
