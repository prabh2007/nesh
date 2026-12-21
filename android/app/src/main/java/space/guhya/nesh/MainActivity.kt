package space.guhya.nesh

import android.Manifest
import android.app.Activity
import android.app.KeyguardManager
import android.app.NotificationManager
import android.content.ActivityNotFoundException
import android.content.ClipData
import android.content.BroadcastReceiver
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.accessibilityservice.AccessibilityServiceInfo
import android.content.pm.ApplicationInfo
import android.content.pm.PackageManager
import android.content.res.Configuration
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import android.hardware.biometrics.BiometricManager
import android.hardware.biometrics.BiometricPrompt
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.CancellationSignal
import android.os.Debug
import android.os.Handler
import android.os.Looper
import android.os.PersistableBundle
import android.os.Process
import android.os.SystemClock
import android.provider.MediaStore
import android.provider.Settings
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.view.WindowInsets
import android.view.WindowInsetsController
import android.view.WindowManager
import android.webkit.CookieManager
import android.webkit.GeolocationPermissions
import android.webkit.PermissionRequest
import android.webkit.RenderProcessGoneDetail
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebStorage
import android.webkit.WebView
import android.webkit.WebViewClient
import android.view.accessibility.AccessibilityManager
import android.widget.Button
import android.widget.FrameLayout
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import android.window.OnBackInvokedCallback
import android.window.OnBackInvokedDispatcher
import org.json.JSONArray
import org.json.JSONObject
import java.io.File

class MainActivity : Activity() {
    companion object {
        const val HOST = "nesh.guhya.space"
        const val HOME = "https://nesh.guhya.space/"
        const val REQ_MEDIA = 21
        const val REQ_GEO = 22
        const val REQ_NOTIF = 23
        const val REQ_CAM_CHOOSER = 24
        const val REQ_FILE = 25
        const val LOCK_GRACE_MS = 30000L
        const val LOCK_BG = 0xFF0B1633.toInt()

        @Volatile
        var instance: MainActivity? = null

        @Volatile
        var visibleNow = false

        private val WEBSITE = listOf("/features", "/how-it-works", "/docs", "/privacy", "/blog", "/download-nesh", "/about", "/search", "/site")
    }

    private lateinit var prefs: Prefs
    private lateinit var root: FrameLayout
    private lateinit var web: WebView
    private lateinit var lockView: View
    private lateinit var lockPad: PinPad
    private lateinit var lockLogo: ImageView
    private lateinit var lockTitle: TextView
    private lateinit var lockBio: Button
    private lateinit var lockUnlock: Button
    private var flowView: FrameLayout? = null
    private var flowPad: PinPad? = null
    private var flowMode = ""
    private var flowStage = 0
    private var flowFirst = ""

    private var barColor = 0
    private var barDark = false
    private var inRoom = false
    private var serviceOn = false
    private var clipPending = false
    private var visible = false
    private var locked = false
    private var promptShowing = false
    private var externalBusy = false
    private var leftAt = 0L
    private var cancel: CancellationSignal? = null
    private var pendingUrl: String? = null
    private var lockOnReturn = false
    private var shakeOn = false
    private val screenOff = object : BroadcastReceiver() {
        override fun onReceive(context: Context?, intent: Intent?) {
            if (prefs.appLock && !locked) lockOnReturn = true
        }
    }
    private val shake = object : SensorEventListener {
        private var last = 0L
        private var hits = 0

        override fun onSensorChanged(e: SensorEvent) {
            val x = e.values[0]
            val y = e.values[1]
            val z = e.values[2]
            val g = Math.sqrt((x * x + y * y + z * z).toDouble()) / 9.81
            if (g < 2.7) return
            val now = SystemClock.elapsedRealtime()
            if (now - last > 900) hits = 0
            if (now - last < 140) return
            last = now
            hits++
            if (hits >= 3) {
                hits = 0
                if (prefs.appLock && !locked && visible && lockAvailable()) lockNow()
            }
        }

        override fun onAccuracyChanged(sensor: Sensor?, accuracy: Int) {}
    }

    private var fileCb: ValueCallback<Array<Uri>>? = null
    private var cameraFile: File? = null
    private var pendingMedia: PermissionRequest? = null
    private var pendingGeo: GeolocationPermissions.Callback? = null
    private var pendingGeoOrigin: String = ""

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        instance = this
        prefs = Prefs(this)
        PrabhLab.start(this)
        cleanCamera()
        Notifier.ensureChannels(this)
        Thread { Vault.sweep(applicationContext) }.start()
        if (Build.VERSION.SDK_INT >= 33) setRecentsScreenshotEnabled(false)
        if (Build.VERSION.SDK_INT >= 33) registerReceiver(screenOff, IntentFilter(Intent.ACTION_SCREEN_OFF), Context.RECEIVER_NOT_EXPORTED)
        else registerReceiver(screenOff, IntentFilter(Intent.ACTION_SCREEN_OFF))

        val night = (resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES
        barDark = if (prefs.barColor != 0) prefs.barDark else night
        barColor = if (prefs.barColor != 0) prefs.barColor else (if (night) 0xFF0B0E1D.toInt() else 0xFFF2F2F7.toInt())

        applySecure()
        setupWindow()

        root = FrameLayout(this)
        root.filterTouchesWhenObscured = true
        root.setBackgroundColor(barColor)
        web = SecureWebView(this)
        configureWebView()
        applyA11y()
        if (Build.VERSION.SDK_INT >= 31) {
            try {
                window.setHideOverlayWindows(true)
            } catch (e: Exception) {
            }
        }
        root.addView(web, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
        lockView = buildLockView()
        lockView.visibility = View.GONE
        root.addView(lockView, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
        setContentView(root)
        installInsets()
        applyBars()

        if (Build.VERSION.SDK_INT >= 33) {
            onBackInvokedDispatcher.registerOnBackInvokedCallback(
                OnBackInvokedDispatcher.PRIORITY_DEFAULT,
                OnBackInvokedCallback { handleBack() }
            )
        }

        if (prefs.appLock && lockAvailable()) lockNow()
        web.loadUrl(targetUrl(intent))
        takeIncoming(intent)
    }

    private fun setupWindow() {
        if (Build.VERSION.SDK_INT >= 30) {
            window.setDecorFitsSystemWindows(false)
        }
        @Suppress("DEPRECATION")
        run {
            window.statusBarColor = Color.TRANSPARENT
            window.navigationBarColor = Color.TRANSPARENT
        }
        window.isNavigationBarContrastEnforced = false
        val lp = window.attributes
        lp.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES
        window.attributes = lp
    }

    @Suppress("DEPRECATION")
    private fun installInsets() {
        root.setOnApplyWindowInsetsListener { v, insets ->
            if (Build.VERSION.SDK_INT >= 30) {
                val i = insets.getInsets(
                    WindowInsets.Type.systemBars() or WindowInsets.Type.displayCutout() or WindowInsets.Type.ime()
                )
                v.setPadding(i.left, i.top, i.right, i.bottom)
                WindowInsets.CONSUMED
            } else {
                v.setPadding(
                    insets.systemWindowInsetLeft,
                    insets.systemWindowInsetTop,
                    insets.systemWindowInsetRight,
                    insets.systemWindowInsetBottom
                )
                insets.consumeSystemWindowInsets()
            }
        }
        root.requestApplyInsets()
    }

    @Suppress("DEPRECATION")
    private fun applyBars() {
        root.setBackgroundColor(if (locked) LOCK_BG else barColor)
        web.setBackgroundColor(barColor)
        val lightIcons = !(if (locked) true else barDark)
        if (Build.VERSION.SDK_INT >= 30) {
            val c = window.insetsController
            val mask = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS or WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS
            c?.setSystemBarsAppearance(if (lightIcons) mask else 0, mask)
        } else {
            var f = View.SYSTEM_UI_FLAG_LAYOUT_STABLE or View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN or View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
            if (lightIcons) f = f or View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR or View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR
            window.decorView.systemUiVisibility = f
        }
    }

    fun applyTheme(dark: Boolean, hex: String) {
        val c = try {
            Color.parseColor(hex)
        } catch (e: Exception) {
            barColor
        }
        barDark = dark
        barColor = c
        prefs.barColor = c
        prefs.barDark = dark
        applyBars()
    }

    fun haptic(kind: String) {
        val c = when (kind) {
            "confirm" -> if (Build.VERSION.SDK_INT >= 30) android.view.HapticFeedbackConstants.CONFIRM else android.view.HapticFeedbackConstants.KEYBOARD_TAP
            "reject" -> if (Build.VERSION.SDK_INT >= 30) android.view.HapticFeedbackConstants.REJECT else android.view.HapticFeedbackConstants.LONG_PRESS
            "heavy" -> android.view.HapticFeedbackConstants.LONG_PRESS
            "tick" -> android.view.HapticFeedbackConstants.CLOCK_TICK
            else -> android.view.HapticFeedbackConstants.KEYBOARD_TAP
        }
        web.performHapticFeedback(c)
    }

    fun applySecure() {
        if (prefs.secure) window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
        else window.clearFlags(WindowManager.LayoutParams.FLAG_SECURE)
    }

    private fun configureWebView() {
        val s = web.settings
        s.javaScriptEnabled = true
        s.domStorageEnabled = true
        s.allowFileAccess = false
        s.mediaPlaybackRequiresUserGesture = false
        s.setSupportMultipleWindows(false)
        s.javaScriptCanOpenWindowsAutomatically = false
        s.cacheMode = WebSettings.LOAD_NO_CACHE
        s.allowContentAccess = false
        s.mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
        s.textZoom = 100
        s.setGeolocationEnabled(true)
        s.safeBrowsingEnabled = false
        web.overScrollMode = View.OVER_SCROLL_NEVER
        web.isHorizontalScrollBarEnabled = false
        web.isVerticalScrollBarEnabled = false
        web.setBackgroundColor(barColor)
        CookieManager.getInstance().setAcceptCookie(false)
        if ((applicationInfo.flags and ApplicationInfo.FLAG_DEBUGGABLE) != 0) WebView.setWebContentsDebuggingEnabled(true)
        web.setRendererPriorityPolicy(WebView.RENDERER_PRIORITY_IMPORTANT, false)
        web.addJavascriptInterface(NeshBridge(this), "NeshNative")
        web.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? {
                val u = request.url
                return if (u.host == HOST && u.scheme == "https") Assets.serve(assets, u) else null
            }

            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                val u = request.url
                if (u.host == HOST && u.scheme == "https") {
                    val path = u.path ?: "/"
                    if (WEBSITE.none { path == it || path.startsWith("$it/") }) return false
                    try {
                        externalBusy = true
                        startActivity(Intent(Intent.ACTION_VIEW, u))
                    } catch (e: ActivityNotFoundException) {
                        externalBusy = false
                    }
                    return true
                }
                val sc = u.scheme ?: ""
                if (sc == "http" || sc == "https" || sc == "mailto" || sc == "tel") {
                    try {
                        startActivity(Intent(Intent.ACTION_VIEW, u))
                    } catch (e: ActivityNotFoundException) {
                    }
                }
                return true
            }

            override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean {
                PrabhLab.rendererGone(this@MainActivity)
                runOnUiThread { recreate() }
                return true
            }
        }
        web.webChromeClient = object : WebChromeClient() {
            override fun onPermissionRequest(request: PermissionRequest) {
                runOnUiThread { handleMediaRequest(request) }
            }

            override fun onPermissionRequestCanceled(request: PermissionRequest) {
                runOnUiThread {
                    if (pendingMedia === request) {
                        pendingMedia = null
                        externalBusy = false
                    }
                }
            }

            override fun onGeolocationPermissionsShowPrompt(origin: String, callback: GeolocationPermissions.Callback) {
                runOnUiThread { handleGeoRequest(origin, callback) }
            }

            override fun onShowFileChooser(webView: WebView, callback: ValueCallback<Array<Uri>>, params: FileChooserParams): Boolean {
                fileCb?.onReceiveValue(null)
                fileCb = callback
                cameraFile = null
                val wantsCamera = params.isCaptureEnabled && acceptsImage(params.acceptTypes)
                if (wantsCamera) {
                    if (checkSelfPermission(Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) {
                        externalBusy = true
                        requestPermissions(arrayOf(Manifest.permission.CAMERA), REQ_CAM_CHOOSER)
                        return true
                    }
                    if (launchCamera(params.createIntent())) return true
                }
                return launchIntent(params.createIntent())
            }
        }
    }

    private fun acceptsImage(types: Array<String>?): Boolean {
        if (types == null || types.isEmpty()) return true
        for (t in types) if (t.isBlank() || t.startsWith("image") || t.startsWith("*/")) return true
        return false
    }

    private fun launchCamera(fallback: Intent): Boolean {
        return try {
            val dir = File(cacheDir, "cam")
            dir.mkdirs()
            val f = File(dir, "IMG_" + System.currentTimeMillis() + ".jpg")
            cameraFile = f
            val uri = Uri.Builder().scheme("content").authority("$packageName.cam").appendPath(f.name).build()
            val i = Intent(MediaStore.ACTION_IMAGE_CAPTURE)
            i.putExtra(MediaStore.EXTRA_OUTPUT, uri)
            i.addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION or Intent.FLAG_GRANT_READ_URI_PERMISSION)
            i.clipData = ClipData.newRawUri("", uri)
            externalBusy = true
            startActivityForResult(i, REQ_FILE)
            true
        } catch (e: Exception) {
            cameraFile = null
            externalBusy = false
            false
        }
    }

    private fun launchIntent(i: Intent): Boolean {
        return try {
            externalBusy = true
            startActivityForResult(i, REQ_FILE)
            true
        } catch (e: Exception) {
            externalBusy = false
            fileCb?.onReceiveValue(null)
            fileCb = null
            false
        }
    }

    @Deprecated("framework callback")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode != REQ_FILE) return
        externalBusy = false
        val cb = fileCb
        fileCb = null
        val cam = cameraFile
        cameraFile = null
        if (cb == null) return
        var res: Array<Uri>? = null
        if (resultCode == RESULT_OK) {
            if (cam != null) {
                if (cam.exists() && cam.length() > 0L) res = arrayOf(Uri.fromFile(cam))
            } else {
                res = WebChromeClient.FileChooserParams.parseResult(resultCode, data)
            }
        }
        cb.onReceiveValue(res)
    }

    private fun handleMediaRequest(req: PermissionRequest) {
        if (req.origin.host != HOST) {
            req.deny()
            return
        }
        pendingMedia?.let { old ->
            pendingMedia = null
            try {
                old.deny()
            } catch (e: Exception) {
            }
        }
        val allowed = ArrayList<String>()
        val need = ArrayList<String>()
        for (r in req.resources) {
            if (r == PermissionRequest.RESOURCE_VIDEO_CAPTURE) {
                allowed.add(r)
                need.add(Manifest.permission.CAMERA)
            } else if (r == PermissionRequest.RESOURCE_AUDIO_CAPTURE) {
                allowed.add(r)
                need.add(Manifest.permission.RECORD_AUDIO)
            }
        }
        if (allowed.isEmpty()) {
            req.deny()
            return
        }
        val missing = need.filter { checkSelfPermission(it) != PackageManager.PERMISSION_GRANTED }
        if (missing.isEmpty()) {
            req.grant(allowed.toTypedArray())
            return
        }
        pendingMedia = req
        externalBusy = true
        requestPermissions(missing.toTypedArray(), REQ_MEDIA)
    }

    private fun handleGeoRequest(origin: String, cb: GeolocationPermissions.Callback) {
        val host = try {
            Uri.parse(origin).host
        } catch (e: Exception) {
            null
        }
        if (host != HOST) {
            cb.invoke(origin, false, false)
            return
        }
        if (locationGranted()) {
            cb.invoke(origin, true, false)
            return
        }
        pendingGeo?.invoke(pendingGeoOrigin, false, false)
        pendingGeo = cb
        pendingGeoOrigin = origin
        externalBusy = true
        requestPermissions(arrayOf(Manifest.permission.ACCESS_COARSE_LOCATION), REQ_GEO)
    }

    private fun locationGranted(): Boolean =
        checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED

    override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<out String>, grantResults: IntArray) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        externalBusy = false
        when (requestCode) {
            REQ_MEDIA -> {
                val req = pendingMedia
                pendingMedia = null
                if (req != null) {
                    val ok = ArrayList<String>()
                    for (r in req.resources) {
                        if (r == PermissionRequest.RESOURCE_VIDEO_CAPTURE && checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) ok.add(r)
                        if (r == PermissionRequest.RESOURCE_AUDIO_CAPTURE && checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) ok.add(r)
                    }
                    if (ok.isEmpty()) req.deny() else req.grant(ok.toTypedArray())
                }
            }
            REQ_GEO -> {
                val cb = pendingGeo
                pendingGeo = null
                cb?.invoke(pendingGeoOrigin, locationGranted(), false)
            }
            REQ_NOTIF -> jsNotifDone(notifPermission())
            REQ_CAM_CHOOSER -> {
                val granted = checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED
                if (granted && launchCamera(Intent())) return
                fileCb?.onReceiveValue(null)
                fileCb = null
            }
        }
    }

    private fun targetUrl(i: Intent?): String {
        val d = i?.data ?: return HOME
        if (i.action != Intent.ACTION_VIEW || d.host != HOST) return HOME
        val q = d.encodedQuery
        val f = d.encodedFragment
        return HOME + (if (q != null) "?$q" else "") + (if (f != null) "#$f" else "")
    }

    private var shareText = ""
    private val shareList = ArrayList<File>()
    private val shareMeta = ArrayList<String>()

    private fun takeIncoming(i: Intent?) {
        if (i == null) return
        val act = i.action
        if (act != Intent.ACTION_SEND && act != Intent.ACTION_SEND_MULTIPLE) return
        val text = (i.getStringExtra(Intent.EXTRA_TEXT) ?: "").take(4000)
        val uris = ArrayList<Uri>()
        val cd = i.clipData
        if (cd != null) for (n in 0 until minOf(cd.itemCount, 10)) cd.getItemAt(n).uri?.let { uris.add(it) }
        if (uris.isEmpty()) {
            try {
                if (act == Intent.ACTION_SEND) {
                    val one = i.getParcelableExtra<Uri>(Intent.EXTRA_STREAM)
                    if (one != null) uris.add(one)
                } else {
                    val many = i.getParcelableArrayListExtra<Uri>(Intent.EXTRA_STREAM)
                    if (many != null) for (u in many.take(10)) uris.add(u)
                }
            } catch (e: Exception) {
            }
        }
        Thread {
            val dir = File(cacheDir, "inbox")
            try {
                dir.deleteRecursively()
                dir.mkdirs()
            } catch (e: Exception) {
            }
            val files = ArrayList<File>()
            val meta = ArrayList<String>()
            for (u in uris) {
                try {
                    if (u.authority?.startsWith(packageName) == true) continue
                    var name = "file"
                    var size = -1L
                    contentResolver.query(u, null, null, null, null)?.use { c ->
                        if (c.moveToFirst()) {
                            val ni = c.getColumnIndex(android.provider.OpenableColumns.DISPLAY_NAME)
                            val si = c.getColumnIndex(android.provider.OpenableColumns.SIZE)
                            if (ni >= 0) name = c.getString(ni) ?: "file"
                            if (si >= 0 && !c.isNull(si)) size = c.getLong(si)
                        }
                    }
                    if (size > 52428800L) continue
                    val mime = contentResolver.getType(u) ?: "application/octet-stream"
                    val clean = name.replace(Regex("[^\\p{L}\\p{N}._ -]"), "_").replace("..", "_").trimStart('.').take(80).ifBlank { "file" }
                    val f = File(dir, files.size.toString() + "_" + clean)
                    var total = 0L
                    contentResolver.openInputStream(u)?.use { ins ->
                        f.outputStream().use { o ->
                            val buf = ByteArray(65536)
                            while (true) {
                                val r = ins.read(buf)
                                if (r < 0) break
                                total += r
                                if (total > 52428800L) throw java.io.IOException("too big")
                                o.write(buf, 0, r)
                            }
                        }
                    }
                    files.add(f)
                    meta.add(org.json.JSONObject().put("n", clean).put("m", mime).put("s", total).toString())
                } catch (e: Exception) {
                }
            }
            runOnUiThread {
                shareText = text
                shareList.clear()
                shareList.addAll(files)
                shareMeta.clear()
                shareMeta.addAll(meta)
                announceShare()
            }
        }.start()
    }

    private fun announceShare() {
        if (locked || (shareText.isEmpty() && shareList.isEmpty())) return
        web.evaluateJavascript("window.__neshShare&&window.__neshShare()", null)
    }

    fun shareInfo(): String {
        if (shareText.isEmpty() && shareList.isEmpty()) return ""
        return org.json.JSONObject().put("t", shareText).put("f", org.json.JSONArray(shareMeta.map { org.json.JSONObject(it) })).toString()
    }

    fun shareRead(idx: Int, off: Int, len: Int): String {
        if (idx < 0 || idx >= shareList.size || len <= 0 || len > 1048576) return ""
        return try {
            java.io.RandomAccessFile(shareList[idx], "r").use { r ->
                r.seek(off.toLong())
                val b = ByteArray(len)
                val n = r.read(b)
                if (n <= 0) "" else android.util.Base64.encodeToString(b, 0, n, android.util.Base64.NO_WRAP)
            }
        } catch (e: Exception) {
            ""
        }
    }

    fun shareDone() {
        shareText = ""
        shareList.clear()
        shareMeta.clear()
        try {
            File(cacheDir, "inbox").deleteRecursively()
        } catch (e: Exception) {
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        takeIncoming(intent)
        if (intent.action == Intent.ACTION_VIEW && intent.data != null) {
            if (locked) pendingUrl = targetUrl(intent) else web.loadUrl(targetUrl(intent))
        }
    }

    private fun handleBack() {
        if (flowView?.visibility == View.VISIBLE) {
            closeFlow()
            return
        }
        if (locked) {
            moveTaskToBack(true)
            return
        }
        web.evaluateJavascript("(function(){try{return window.__neshBack?window.__neshBack():false}catch(e){return false}})()") { r ->
            if (r != "true") {
                val path = try {
                    Uri.parse(web.url ?: HOME).path ?: "/"
                } catch (e: Exception) {
                    "/"
                }
                if (path != "/" && path.isNotEmpty()) web.loadUrl(HOME) else moveTaskToBack(true)
            }
        }
    }

    @Deprecated("used below Android 13")
    override fun onBackPressed() {
        handleBack()
    }

    private fun secureDevice(): Boolean {
        val km = getSystemService(Context.KEYGUARD_SERVICE) as KeyguardManager
        return km.isDeviceSecure
    }

    private fun lockAvailable(): Boolean = prefs.pinData != null || secureDevice()

    private fun pill(label: String, filled: Boolean): Button {
        val b = Button(this)
        b.text = label
        b.isAllCaps = false
        b.setTextColor(Color.WHITE)
        b.setTextSize(android.util.TypedValue.COMPLEX_UNIT_DIP, 15f)
        b.stateListAnimator = null
        b.minHeight = 0
        b.minimumHeight = 0
        val d = resources.displayMetrics.density
        val g = GradientDrawable()
        g.cornerRadius = 26 * d
        g.setColor(if (filled) 0xFF5B8DEF.toInt() else 0x24FFFFFF)
        b.background = g
        b.setPadding((22 * d).toInt(), (13 * d).toInt(), (22 * d).toInt(), (13 * d).toInt())
        b.filterTouchesWhenObscured = true
        return b
    }

    private fun buildLockView(): View {
        val d = resources.displayMetrics.density
        val host = FrameLayout(this)
        host.setBackgroundColor(LOCK_BG)
        host.isClickable = true
        host.isFocusable = true
        host.filterTouchesWhenObscured = true
        val scroll = ScrollView(this)
        scroll.isFillViewport = true
        scroll.overScrollMode = View.OVER_SCROLL_NEVER
        scroll.isVerticalScrollBarEnabled = false
        val v = LinearLayout(this)
        v.orientation = LinearLayout.VERTICAL
        v.gravity = Gravity.CENTER
        v.setPadding((16 * d).toInt(), (16 * d).toInt(), (16 * d).toInt(), (16 * d).toInt())
        val logo = ImageView(this)
        lockLogo = logo
        logo.setImageResource(R.drawable.ic_launcher_foreground)
        v.addView(logo, LinearLayout.LayoutParams((110 * d).toInt(), (110 * d).toInt()))
        val t = TextView(this)
        lockTitle = t
        t.text = "Nesh is locked"
        t.setTextColor(Color.WHITE)
        t.setTextSize(android.util.TypedValue.COMPLEX_UNIT_DIP, 22f)
        t.typeface = Typeface.DEFAULT_BOLD
        t.gravity = Gravity.CENTER
        v.addView(t, LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT))
        lockPad = PinPad(this) { onPin(it) }
        val plp = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT)
        plp.topMargin = (8 * d).toInt()
        v.addView(lockPad, plp)
        lockBio = pill("Use fingerprint or face", false)
        lockBio.setOnClickListener { promptUnlock() }
        val blp = LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT)
        blp.topMargin = (6 * d).toInt()
        v.addView(lockBio, blp)
        lockUnlock = pill("Unlock", true)
        lockUnlock.setOnClickListener { promptUnlock() }
        val lp = LinearLayout.LayoutParams((220 * d).toInt(), ViewGroup.LayoutParams.WRAP_CONTENT)
        lp.topMargin = (24 * d).toInt()
        v.addView(lockUnlock, lp)
        scroll.addView(v, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT))
        host.addView(scroll, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
        return host
    }

    @Suppress("DEPRECATION")
    private fun bioAvailable(): Boolean = try {
        val bm = getSystemService(BiometricManager::class.java)
        if (Build.VERSION.SDK_INT >= 30) bm.canAuthenticate(BiometricManager.Authenticators.BIOMETRIC_STRONG) == BiometricManager.BIOMETRIC_SUCCESS
        else bm.canAuthenticate() == BiometricManager.BIOMETRIC_SUCCESS
    } catch (e: Exception) {
        false
    }

    private fun refreshLockUi() {
        val pinOn = prefs.pinData != null

        val side = ((if (pinOn) 56 else 110) * resources.displayMetrics.density).toInt()
        lockLogo.layoutParams = LinearLayout.LayoutParams(side, side)
        lockTitle.visibility = if (pinOn) View.GONE else View.VISIBLE
        lockPad.visibility = if (pinOn) View.VISIBLE else View.GONE
        lockUnlock.visibility = if (pinOn) View.GONE else View.VISIBLE
        lockBio.visibility = if (pinOn && prefs.bioUnlock && bioAvailable()) View.VISIBLE else View.GONE
        if (pinOn) {
            lockPad.setTitle("Enter your Nesh PIN")
            lockPad.setMessage("")
            lockPad.reset()
        }
    }

    private fun checkPin(pin: String, allowDuress: Boolean = true): String? {
        val now = System.currentTimeMillis()
        if (now < prefs.pinUntil) return "Too many tries. Wait " + ((prefs.pinUntil - now) / 1000 + 1) + "s"
        if (PinVault.verify(pin, prefs.pinData)) {
            prefs.pinFails = 0
            prefs.pinUntil = 0L
            return null
        }
        if (allowDuress && prefs.duressData != null && PinVault.verify(pin, prefs.duressData)) {
            duressWipe()
            return null
        }
        val f = prefs.pinFails + 1
        prefs.pinFails = f
        prefs.logGuard("pin")
        if (prefs.pinWipe && f >= 10) {
            wipeAndExit()
            return "Wiped"
        }
        if (f >= 5) {
            val wait = minOf(3600L, 30L shl minOf(f - 5, 6))
            prefs.pinUntil = now + wait * 1000L
            return "Wrong PIN. Wait " + wait + "s"
        }
        return "Wrong PIN (" + f + " of 5)"
    }

    private fun duressWipe() {
        stopKeepAlive()
        try {
            web.loadUrl("about:blank")
            web.clearHistory()
            web.clearCache(true)
        } catch (e: Exception) {
        }
        try {
            WebStorage.getInstance().deleteAllData()
        } catch (e: Exception) {
        }
        Vault.wipeAll(applicationContext)
        Seal.forget(applicationContext)
        try {
            Notifier.cancelAll(this)
            cacheDir.deleteRecursively()
        } catch (e: Exception) {
        }
        prefs.pinData = null
        prefs.duressData = null
        prefs.pinWipe = false
        prefs.pinFails = 0
        prefs.pinUntil = 0L
        prefs.appLock = false
        prefs.guard = ""
        Handler(Looper.getMainLooper()).postDelayed({ web.loadUrl(HOME) }, 400)
    }

    private fun onPin(pin: String) {
        val bad = checkPin(pin)
        if (bad == null) {
            lockPad.setMessage("")
            unlock()
        } else {
            lockPad.reset()
            lockPad.error(bad)
        }
    }

    fun startPinFlow(mode: String) {
        if (locked) return
        if (mode != "set" && prefs.pinData == null) return
        if (mode == "set" && prefs.pinData != null) return
        if (mode == "drm" && prefs.duressData == null) return
        flowMode = mode
        flowFirst = ""
        flowStage = if (mode == "set") 1 else 0
        if (flowView == null) {
            val d = resources.displayMetrics.density
            val fv = FrameLayout(this)
            fv.setBackgroundColor(LOCK_BG)
            fv.isClickable = true
            fv.filterTouchesWhenObscured = true
            val sv = ScrollView(this)
            sv.isFillViewport = true
            sv.overScrollMode = View.OVER_SCROLL_NEVER
            sv.isVerticalScrollBarEnabled = false
            val col = LinearLayout(this)
            col.orientation = LinearLayout.VERTICAL
            col.gravity = Gravity.CENTER
            col.setPadding((16 * d).toInt(), (16 * d).toInt(), (16 * d).toInt(), (16 * d).toInt())
            val pad = PinPad(this) { onFlowPin(it) }
            col.addView(pad, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT))
            val cancel = pill("Cancel", false)
            cancel.setOnClickListener { closeFlow() }
            val clp = LinearLayout.LayoutParams((200 * d).toInt(), ViewGroup.LayoutParams.WRAP_CONTENT)
            clp.topMargin = (10 * d).toInt()
            col.addView(cancel, clp)
            sv.addView(col, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT))
            fv.addView(sv, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
            root.addView(fv, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
            flowView = fv
            flowPad = pad
        }
        flowView?.visibility = View.VISIBLE
        flowTitle()
    }

    private fun flowTitle() {
        val p = flowPad ?: return
        p.reset()
        p.setMessage("")
        p.setTitle(
            when (flowStage) {
                0 -> "Enter your current PIN"
                1 -> if (flowMode == "dset") "Choose a duress PIN" else if (flowMode == "change") "Choose a new PIN" else "Choose a PIN (4 to 12 digits)"
                else -> "Repeat the PIN"
            }
        )
    }

    private fun closeFlow(msg: String? = null) {
        flowView?.visibility = View.GONE
        flowPad?.reset()
        flowFirst = ""
        val js = "window.__neshPrefs&&window.__neshPrefs();" + if (msg != null) "window.__neshToast&&window.__neshToast(" + org.json.JSONObject.quote(msg) + ")" else ""
        web.evaluateJavascript(js, null)
    }

    private fun onFlowPin(pin: String) {
        val p = flowPad ?: return
        when (flowStage) {
            0 -> {
                val bad = checkPin(pin, false)
                if (bad != null) {
                    p.reset()
                    p.error(bad)
                } else if (flowMode == "remove") {
                    prefs.pinData = null
                    prefs.duressData = null
                    prefs.pinWipe = false
                    if (!secureDevice()) prefs.appLock = false
                    closeFlow("PIN removed")
                } else if (flowMode == "drm") {
                    prefs.duressData = null
                    closeFlow("Duress PIN removed")
                } else {
                    flowStage = 1
                    flowTitle()
                }
            }
            1 -> {
                if (PinVault.weak(pin)) {
                    p.reset()
                    p.error("Too easy to guess. Avoid repeats and runs like 1234")
                } else if (flowMode == "dset" && PinVault.verify(pin, prefs.pinData)) {
                    p.reset()
                    p.error("The duress PIN must differ from your PIN")
                } else if (flowMode == "change" && prefs.duressData != null && PinVault.verify(pin, prefs.duressData)) {
                    p.reset()
                    p.error("That matches your duress PIN")
                } else {
                    flowFirst = pin
                    flowStage = 2
                    flowTitle()
                }
            }
            else -> {
                if (pin == flowFirst) {
                    if (flowMode == "dset") {
                        prefs.duressData = PinVault.create(pin)
                        closeFlow("Duress PIN set")
                    } else {
                        prefs.pinData = PinVault.create(pin)
                        prefs.pinFails = 0
                        prefs.pinUntil = 0L
                        prefs.appLock = true
                        closeFlow(if (flowMode == "change") "PIN changed" else "PIN set. Nesh now needs it to open")
                    }
                } else {
                    flowStage = 1
                    flowFirst = ""
                    flowTitle()
                    p.error("The two PINs were different. Try again")
                }
            }
        }
    }

    private fun lockNow() {
        locked = true
        refreshLockUi()
        lockView.visibility = View.VISIBLE
        applyBars()
    }

    private fun unlock() {
        locked = false
        lockOnReturn = false
        lockPad.reset()
        lockView.visibility = View.GONE
        applyBars()
        announceShare()
        val u = pendingUrl
        pendingUrl = null
        if (u != null) web.loadUrl(u)
    }

    @Suppress("DEPRECATION")
    private fun promptUnlock() {
        if (promptShowing) return
        val pinOn = prefs.pinData != null
        if (pinOn) {

            if (!prefs.bioUnlock || !bioAvailable()) return
        } else if (!secureDevice()) {
            unlock()
            return
        }
        promptShowing = true
        try {
            val b = BiometricPrompt.Builder(this).setTitle("Unlock Nesh").setSubtitle(if (pinOn) "Use your fingerprint or face" else "Confirm it is you")
            if (pinOn) {
                if (Build.VERSION.SDK_INT >= 30) b.setAllowedAuthenticators(BiometricManager.Authenticators.BIOMETRIC_STRONG)
                b.setNegativeButton("Use PIN", mainExecutor) { _, _ -> promptShowing = false }
            } else if (Build.VERSION.SDK_INT >= 30) {
                b.setAllowedAuthenticators(BiometricManager.Authenticators.BIOMETRIC_WEAK or BiometricManager.Authenticators.DEVICE_CREDENTIAL)
            } else {
                b.setDeviceCredentialAllowed(true)
            }
            val sig = CancellationSignal()
            cancel = sig
            b.build().authenticate(sig, mainExecutor, object : BiometricPrompt.AuthenticationCallback() {
                override fun onAuthenticationSucceeded(result: BiometricPrompt.AuthenticationResult) {
                    promptShowing = false
                    unlock()
                }

                override fun onAuthenticationError(errorCode: Int, errString: CharSequence?) {
                    promptShowing = false
                }
            })
        } catch (e: Exception) {
            promptShowing = false
        }
    }

    override fun onStart() {
        super.onStart()
        visible = true
        visibleNow = true
        web.onResume()
        val grace = if (prefs.lockFast) 0L else LOCK_GRACE_MS
        val away = leftAt != 0L && SystemClock.elapsedRealtime() - leftAt > grace
        if (prefs.appLock && !locked && !externalBusy && (away || lockOnReturn) && lockAvailable()) lockNow()
        lockOnReturn = false
        externalBusy = false
        startShake()

        KeepAliveService.instance?.setWatching(false)
        Notifier.clearMessages(this)
        refreshService()
    }

    override fun onWindowFocusChanged(hasFocus: Boolean) {
        super.onWindowFocusChanged(hasFocus)
        if (hasFocus && clipPending) clearClipIfOurs()
    }

    override fun onResume() {
        super.onResume()
        if (locked) promptUnlock()
        else web.evaluateJavascript("window.__neshResume&&window.__neshResume()", null)
    }

    private fun startShake() {
        if (shakeOn || !prefs.shakeLock || !prefs.appLock) return
        try {
            val sm = getSystemService(Context.SENSOR_SERVICE) as SensorManager
            val s = sm.getDefaultSensor(Sensor.TYPE_ACCELEROMETER) ?: return
            sm.registerListener(shake, s, SensorManager.SENSOR_DELAY_UI)
            shakeOn = true
        } catch (e: Exception) {
        }
    }

    private fun stopShake() {
        if (!shakeOn) return
        try {
            (getSystemService(Context.SENSOR_SERVICE) as SensorManager).unregisterListener(shake)
        } catch (e: Exception) {
        }
        shakeOn = false
    }

    override fun onStop() {
        stopShake()
        visible = false
        visibleNow = false
        if (!externalBusy) try { File(cacheDir, "shared").deleteRecursively() } catch (e: Exception) {}
        prefs.lastClosed = System.currentTimeMillis()
        if (!externalBusy) leftAt = SystemClock.elapsedRealtime()
        if (!webKept()) web.onPause()
        if (prefs.bgAlerts) KeepAliveService.instance?.setWatching(true)
        cancel?.cancel()
        promptShowing = false
        super.onStop()
    }

    override fun onDestroy() {
        try {
            unregisterReceiver(screenOff)
        } catch (e: Exception) {
        }
        stopShake()
        instance = null
        visibleNow = false

        if (prefs.bgAlerts) KeepAliveService.instance?.setWatching(true) else stopKeepAlive()
        if (Build.VERSION.SDK_INT >= 33) {
            fileCb?.onReceiveValue(null)
        }
        try {
            root.removeView(web)
            web.destroy()
        } catch (e: Exception) {
        }
        super.onDestroy()
    }

    fun prefsJson(): String {
        val o = JSONObject()
        o.put("appLock", prefs.appLock)
        o.put("secure", prefs.secure)
        o.put("keepAlive", prefs.keepAlive)
        o.put("bgAlerts", prefs.bgAlerts)
        o.put("lockFast", prefs.lockFast)
        o.put("clipClear", prefs.clipClear)
        o.put("autoSave", prefs.autoSave)
        o.put("pin", prefs.pinData != null)
        o.put("bioUnlock", prefs.bioUnlock)
        o.put("pinWipe", prefs.pinWipe)
        o.put("scrKb", prefs.scrKb)
        o.put("duress", prefs.duressData != null)
        o.put("hideA11y", prefs.hideA11y)
        o.put("shakeLock", prefs.shakeLock)
        o.put("canBio", bioAvailable())
        o.put("canLock", secureDevice())
        o.put("version", versionName())
        return o.toString()
    }

    @Suppress("DEPRECATION")
    private fun versionName(): String = try {
        packageManager.getPackageInfo(packageName, 0).versionName ?: ""
    } catch (e: Exception) {
        ""
    }

    fun setPref(key: String, value: Boolean): Boolean {
        when (key) {
            "appLock" -> {
                if (value && !secureDevice() && prefs.pinData == null) return false
                if (!value && prefs.pinData != null) return false
                prefs.appLock = value
            }
            "secure" -> {
                prefs.secure = value
                runOnUiThread { applySecure() }
            }
            "keepAlive" -> {
                prefs.keepAlive = value
                runOnUiThread { refreshService() }
            }
            "bgAlerts" -> {
                prefs.bgAlerts = value
                runOnUiThread {
                    if (!value) KeepAliveService.instance?.setWatching(false)
                    refreshService()
                }
            }
            "lockFast" -> prefs.lockFast = value
            "clipClear" -> prefs.clipClear = value
            "autoSave" -> prefs.autoSave = value
            "bioUnlock" -> {
                if (value && !bioAvailable()) return false
                prefs.bioUnlock = value
            }
            "pinWipe" -> {
                if (value && prefs.pinData == null) return false
                prefs.pinWipe = value
            }
            "scrKb" -> prefs.scrKb = value
            "hideA11y" -> {
                prefs.hideA11y = value
                runOnUiThread { applyA11y() }
            }
            "shakeLock" -> {
                if (value && !prefs.appLock) return false
                prefs.shakeLock = value
                runOnUiThread {
                    stopShake()
                    startShake()
                }
            }
            else -> return false
        }
        return true
    }

    fun setInRoom(v: Boolean) {
        inRoom = v
        if (v && Build.VERSION.SDK_INT >= 33 && !prefs.notifAsked && notifPermission() == "default") requestNotifPermission()
        refreshService()
    }

    private fun serviceWanted(): Boolean = prefs.bgAlerts || (inRoom && prefs.keepAlive)

    private fun webKept(): Boolean = serviceOn && inRoom && prefs.keepAlive

    private fun refreshService() {
        val want = serviceWanted()
        if (want && !serviceOn) {
            try {
                startForegroundService(Intent(this, KeepAliveService::class.java))
                serviceOn = true
            } catch (e: Exception) {
                serviceOn = false
            }
        } else if (!want && serviceOn) {
            stopKeepAlive()
        }
        if (!visible && !webKept()) web.onPause()
    }

    private fun stopKeepAlive() {
        try {
            stopService(Intent(this, KeepAliveService::class.java))
        } catch (e: Exception) {
        }
        serviceOn = false
    }

    fun onKeepAliveStopped() {
        runOnUiThread {
            serviceOn = false
            if (!visible) web.onPause()
            web.evaluateJavascript("window.__neshPrefs&&window.__neshPrefs()", null)
        }
    }

    fun notifPermission(): String {
        val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        val on = nm.areNotificationsEnabled()
        if (Build.VERSION.SDK_INT >= 33) {
            val granted = checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED
            if (granted && on) return "granted"
            return if (prefs.notifAsked) "denied" else "default"
        }
        return if (on) "granted" else "denied"
    }

    fun requestNotifPermission() {
        if (Build.VERSION.SDK_INT < 33 || notifPermission() == "granted") {
            jsNotifDone(notifPermission())
            return
        }
        prefs.notifAsked = true
        externalBusy = true
        requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), REQ_NOTIF)
    }

    private fun jsNotifDone(p: String) {
        web.evaluateJavascript("window.__neshNotifDone&&window.__neshNotifDone('$p')", null)
    }

    fun shareText(title: String, text: String, url: String) {
        val body = listOf(text, url).filter { it.isNotBlank() }.joinToString("\n")
        val i = Intent(Intent.ACTION_SEND)
        i.type = "text/plain"
        if (title.isNotBlank()) i.putExtra(Intent.EXTRA_SUBJECT, title)
        i.putExtra(Intent.EXTRA_TEXT, body)
        externalBusy = true
        try {
            startActivity(Intent.createChooser(i, null))
        } catch (e: Exception) {
            externalBusy = false
        }
    }

    fun shareStored(name: String, mime: String) {
        val uri = Uri.Builder().scheme("content").authority("$packageName.share").appendPath(name).build()
        val i = Intent(Intent.ACTION_SEND)
        i.type = if (mime.isBlank()) "application/octet-stream" else mime
        i.putExtra(Intent.EXTRA_STREAM, uri)
        i.clipData = ClipData.newRawUri("", uri)
        i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        externalBusy = true
        try {
            startActivity(Intent.createChooser(i, null))
        } catch (e: Exception) {
            externalBusy = false
        }
    }

    fun openStored(name: String, mime: String): Boolean {
        val uri = Uri.Builder().scheme("content").authority("$packageName.share").appendPath(name).build()
        val t = if (mime.isBlank()) "application/octet-stream" else mime
        val i = Intent(Intent.ACTION_VIEW)
        i.setDataAndType(uri, t)
        i.clipData = ClipData.newRawUri("", uri)
        i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        externalBusy = true
        return try {
            startActivity(i)
            true
        } catch (e: Exception) {
            externalBusy = false
            false
        }
    }

    fun copyText(text: String) {
        val cm = getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
        val clip = ClipData.newPlainText("Nesh", text)
        val ex = PersistableBundle()
        ex.putBoolean("android.content.extra.IS_SENSITIVE", true)
        clip.description.extras = ex
        cm.setPrimaryClip(clip)
        if (prefs.clipClear) {
            clipPending = true
            Handler(Looper.getMainLooper()).postDelayed({ clearClipIfOurs() }, 60000L)
        }
    }

    private fun clearClipIfOurs() {
        if (!clipPending) return
        try {
            val cm = getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
            val label = cm.primaryClipDescription?.label?.toString()
            if (label == "Nesh") cm.clearPrimaryClip()
            clipPending = false
        } catch (e: Exception) {
        }
    }

    override fun onTrimMemory(level: Int) {
        super.onTrimMemory(level)
        PrabhLab.trim(level)
    }

    private fun applyA11y() {
        web.importantForAccessibility = if (prefs.hideA11y) View.IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS else View.IMPORTANT_FOR_ACCESSIBILITY_AUTO
    }

    fun securityReport(): String {
        val o = JSONObject()
        var root = false
        for (p in arrayOf("/system/bin/su", "/system/xbin/su", "/sbin/su", "/system/app/Superuser.apk", "/data/local/xbin/su", "/data/local/bin/su")) {
            if (File(p).exists()) root = true
        }
        if (Build.TAGS?.contains("test-keys") == true) root = true
        o.put("root", root)
        o.put("debugger", Debug.isDebuggerConnected() || Debug.waitingForDebugger())
        o.put("screenLock", secureDevice())
        var adb = false
        try {
            adb = Settings.Global.getInt(contentResolver, Settings.Global.ADB_ENABLED, 0) == 1
        } catch (e: Exception) {
        }
        o.put("adb", adb)
        var patchDays = -1
        try {
            val sp = Build.VERSION.SECURITY_PATCH
            if (sp.isNotBlank()) {
                patchDays = java.time.temporal.ChronoUnit.DAYS.between(java.time.LocalDate.parse(sp), java.time.LocalDate.now()).toInt()
            }
        } catch (e: Exception) {
        }
        o.put("patchDays", patchDays)
        val arr = JSONArray()
        try {
            val am = getSystemService(Context.ACCESSIBILITY_SERVICE) as AccessibilityManager
            for (sv in am.getEnabledAccessibilityServiceList(AccessibilityServiceInfo.FEEDBACK_ALL_MASK)) {
                val info = sv.resolveInfo.serviceInfo
                val sys = (info.applicationInfo.flags and ApplicationInfo.FLAG_SYSTEM) != 0
                if (!sys) arr.put(sv.resolveInfo.loadLabel(packageManager).toString())
            }
        } catch (e: Exception) {
        }
        o.put("a11y", arr)
        return o.toString()
    }

    fun guardLog(): String {
        val arr = JSONArray()
        for (e in prefs.guard.split(";")) {
            val p = e.split(",")
            if (p.size != 2) continue
            val t = p[0].toLongOrNull() ?: continue
            val o = JSONObject()
            o.put("t", t)
            o.put("k", p[1])
            arr.put(o)
        }
        return arr.toString()
    }

    fun guardClear() {
        prefs.guard = ""
    }

    fun openSystem(kind: String) {
        when (kind) {
            "lock" -> openSettings(Intent(Settings.ACTION_SECURITY_SETTINGS))
            "a11y" -> openSettings(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS))
            "dev" -> openSettings(Intent(Settings.ACTION_APPLICATION_DEVELOPMENT_SETTINGS))
            "about" -> openSettings(Intent(Settings.ACTION_DEVICE_INFO_SETTINGS))
        }
    }

    fun openSite(url: String) {
        val u = Uri.parse(url)
        val host = u.host ?: return
        if (u.scheme != "https" || !(host == "guhya.space" || host.endsWith(".guhya.space"))) return
        openSettings(Intent(Intent.ACTION_VIEW, u))
    }

    fun openAppSettings() {
        openSettings(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", packageName, null)))
    }

    fun openNotifSettings() {
        val i = Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS)
        i.putExtra(Settings.EXTRA_APP_PACKAGE, packageName)
        openSettings(i)
    }

    fun openBatterySettings() {
        openSettings(Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS))
    }

    private fun openSettings(i: Intent) {
        externalBusy = true
        try {
            startActivity(i)
        } catch (e: Exception) {
            externalBusy = false
        }
    }

    fun wipeAndExit() {
        stopKeepAlive()
        try {
            web.loadUrl("about:blank")
            web.clearHistory()
            web.clearCache(true)
            web.clearFormData()
        } catch (e: Exception) {
        }
        try {
            WebStorage.getInstance().deleteAllData()
            CookieManager.getInstance().removeAllCookies(null)
        } catch (e: Exception) {
        }
        Vault.wipeAll(applicationContext)
        Seal.forget(applicationContext)
        try {
            Notifier.cancelAll(this)
            cacheDir.deleteRecursively()
        } catch (e: Exception) {
        }
        prefs.guard = ""
        finishAndRemoveTask()
        Handler(Looper.getMainLooper()).postDelayed({ Process.killProcess(Process.myPid()) }, 500)
    }

    private fun cleanCamera() {
        try {
            File(cacheDir, "cam").listFiles()?.forEach { it.delete() }
            File(cacheDir, "inbox").deleteRecursively()
        } catch (e: Exception) {
        }
    }
}
