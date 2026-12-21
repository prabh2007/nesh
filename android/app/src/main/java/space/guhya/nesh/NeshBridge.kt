package space.guhya.nesh

import android.content.ContentValues
import android.net.Uri
import android.os.Environment
import android.provider.MediaStore
import android.util.Base64
import android.webkit.JavascriptInterface
import java.io.OutputStream

class NeshBridge(private val a: MainActivity) {
    private var out: OutputStream? = null
    private var target: Uri? = null
    private var savedName: String = ""

    @JavascriptInterface
    fun getPrefs(): String = a.prefsJson()

    @JavascriptInterface
    fun securityReport(): String = a.securityReport()

    @JavascriptInterface
    fun guardLog(): String = a.guardLog()

    @JavascriptInterface
    fun prabhReport(): String = PrabhLab.report(a)

    @JavascriptInterface
    fun prabhClear() {
        PrabhLab.clear(a)
    }

    @JavascriptInterface
    fun guardClear() {
        a.guardClear()
    }

    @JavascriptInterface
    fun openSystem(kind: String) {
        a.runOnUiThread { a.openSystem(kind) }
    }

    @JavascriptInterface
    fun openSite(url: String) {
        a.runOnUiThread { a.openSite(url) }
    }

    @JavascriptInterface
    fun seal(s: String): String = Seal.seal(a, s)

    @JavascriptInterface
    fun open(s: String): String? = Seal.open(a, s)

    @JavascriptInterface
    fun vaultBegin(room: String, id: String, expiry: String): Int = Vault.begin(a, room, id, expiry.toLongOrNull() ?: 0L)

    @JavascriptInterface
    fun vaultChunk(h: Int, b64: String): Boolean = Vault.chunk(h, Base64.decode(b64, Base64.DEFAULT))

    @JavascriptInterface
    fun vaultEnd(h: Int): Boolean = Vault.end(h)

    @JavascriptInterface
    fun vaultAbort(h: Int) = Vault.abort(h)

    @JavascriptInterface
    fun vaultHas(room: String, id: String): Boolean = Vault.has(a, room, id)

    @JavascriptInterface
    fun vaultOpen(room: String, id: String): Int = Vault.open(a, room, id)

    @JavascriptInterface
    fun vaultNext(h: Int): String? {
        val b = Vault.next(h) ?: return null
        return if (b.isEmpty()) "" else Base64.encodeToString(b, Base64.NO_WRAP)
    }

    @JavascriptInterface
    fun vaultUsage(): Long = Vault.usage(a)

    @JavascriptInterface
    fun vaultClose(h: Int) = Vault.close(h)

    @JavascriptInterface
    fun vaultDel(room: String, id: String) = Vault.del(a, room, id)

    @JavascriptInterface
    fun vaultDelRoom(room: String) = Vault.delRoom(a, room)

    @JavascriptInterface
    fun vaultWipe() = Vault.wipeAll(a)

    @JavascriptInterface
    fun setPref(key: String, value: Boolean): Boolean = a.setPref(key, value)

    @JavascriptInterface
    fun setTheme(dark: Boolean, hex: String) {
        a.runOnUiThread { a.applyTheme(dark, hex) }
    }

    @JavascriptInterface
    fun setInRoom(inRoom: Boolean) {
        a.runOnUiThread { a.setInRoom(inRoom) }
    }

    @JavascriptInterface
    fun notifPermission(): String = a.notifPermission()

    @JavascriptInterface
    fun requestNotifPermission() {
        a.runOnUiThread { a.requestNotifPermission() }
    }

    @JavascriptInterface
    fun notify(title: String, body: String, tag: String) {
        if (a.notifPermission() == "granted") Notifier.message(a, title, body, tag)
    }

    @JavascriptInterface
    fun share(title: String, text: String, url: String) {
        a.runOnUiThread { a.shareText(title, text, url) }
    }

    @JavascriptInterface
    fun copy(text: String) {
        a.runOnUiThread { a.copyText(text) }
    }

    @JavascriptInterface
    fun openAppSettings() {
        a.runOnUiThread { a.openAppSettings() }
    }

    @JavascriptInterface
    fun openNotifSettings() {
        a.runOnUiThread { a.openNotifSettings() }
    }

    @JavascriptInterface
    fun openBatterySettings() {
        a.runOnUiThread { a.openBatterySettings() }
    }

    @JavascriptInterface
    fun haptic(kind: String) {
        a.runOnUiThread { a.haptic(kind) }
    }

    @JavascriptInterface
    fun pinFlow(mode: String) {
        a.runOnUiThread { a.startPinFlow(mode) }
    }

    @JavascriptInterface
    fun shareInfo(): String = a.shareInfo()

    @JavascriptInterface
    fun shareRead(idx: Int, off: Int, len: Int): String = a.shareRead(idx, off, len)

    @JavascriptInterface
    fun shareDone() {
        a.runOnUiThread { a.shareDone() }
    }

    @JavascriptInterface
    fun wipe() {
        a.runOnUiThread { a.wipeAndExit() }
    }

    @JavascriptInterface
    @Synchronized
    fun saveBegin(name: String, mime: String): Boolean {
        abort()
        return try {
            val clean = name.replace(Regex("[\\\\/:*?\"<>|\\u0000-\\u001f]"), "_").trim().take(120).ifBlank { "file" }
            val v = ContentValues()
            v.put(MediaStore.MediaColumns.DISPLAY_NAME, clean)
            v.put(MediaStore.MediaColumns.MIME_TYPE, mime.ifBlank { "application/octet-stream" })
            v.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/Nesh")
            v.put(MediaStore.MediaColumns.IS_PENDING, 1)
            val u = a.contentResolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v)
            if (u == null) {
                false
            } else {
                val s = a.contentResolver.openOutputStream(u)
                if (s == null) {
                    a.contentResolver.delete(u, null, null)
                    false
                } else {
                    out = s
                    target = u
                    savedName = clean
                    true
                }
            }
        } catch (e: Exception) {
            out = null
            target = null
            false
        }
    }

    @JavascriptInterface
    @Synchronized
    fun saveBeginMedia(name: String, mime: String): Boolean {
        abort()
        return try {
            val clean = name.replace(Regex("[\\\\/:*?\"<>|\\u0000-\\u001f]"), "_").trim().take(120).ifBlank { "file" }
            val m = mime.ifBlank { "application/octet-stream" }
            val base: Uri
            val rel: String
            when {
                m.startsWith("image/") -> { base = MediaStore.Images.Media.EXTERNAL_CONTENT_URI; rel = Environment.DIRECTORY_PICTURES + "/Nesh" }
                m.startsWith("video/") -> { base = MediaStore.Video.Media.EXTERNAL_CONTENT_URI; rel = Environment.DIRECTORY_MOVIES + "/Nesh" }
                m.startsWith("audio/") -> { base = MediaStore.Audio.Media.EXTERNAL_CONTENT_URI; rel = Environment.DIRECTORY_MUSIC + "/Nesh" }
                else -> { base = MediaStore.Downloads.EXTERNAL_CONTENT_URI; rel = Environment.DIRECTORY_DOWNLOADS + "/Nesh" }
            }
            val v = ContentValues()
            v.put(MediaStore.MediaColumns.DISPLAY_NAME, clean)
            v.put(MediaStore.MediaColumns.MIME_TYPE, m)
            v.put(MediaStore.MediaColumns.RELATIVE_PATH, rel)
            v.put(MediaStore.MediaColumns.IS_PENDING, 1)
            val u = a.contentResolver.insert(base, v)
            val s = if (u == null) null else a.contentResolver.openOutputStream(u)
            if (u == null || s == null) {
                if (u != null) a.contentResolver.delete(u, null, null)
                false
            } else {
                out = s
                target = u
                savedName = clean
                true
            }
        } catch (e: Exception) {
            out = null
            target = null
            false
        }
    }

    @JavascriptInterface
    @Synchronized
    fun shareBegin(name: String): Boolean {
        abort()
        return try {
            val dir = java.io.File(a.cacheDir, "shared")
            dir.deleteRecursively()
            dir.mkdirs()
            val clean = name.replace(Regex("[^\\p{L}\\p{N}._ -]"), "_").replace("..", "_").trim().trimStart('.').take(80).ifBlank { "file" }
            val f = java.io.File(dir, clean)
            out = java.io.FileOutputStream(f)
            target = null
            savedName = clean
            true
        } catch (e: Exception) {
            out = null
            false
        }
    }

    @JavascriptInterface
    @Synchronized
    fun shareEnd(mime: String): Boolean {
        val n = saveEnd()
        if (n.isBlank()) return false
        a.runOnUiThread { a.shareStored(n, mime) }
        return true
    }

    @JavascriptInterface
    @Synchronized
    fun openEnd(mime: String): Boolean {
        val n = saveEnd()
        if (n.isBlank()) return false
        val ft = java.util.concurrent.FutureTask<Boolean> { a.openStored(n, mime) }
        a.runOnUiThread(ft)
        return try {
            ft.get(4, java.util.concurrent.TimeUnit.SECONDS)
        } catch (e: Exception) {
            false
        }
    }

    @JavascriptInterface
    @Synchronized
    fun saveChunk(b64: String) {
        out?.write(Base64.decode(b64, Base64.DEFAULT))
    }

    @JavascriptInterface
    @Synchronized
    fun saveEnd(): String {
        val u = target
        try {
            out?.flush()
            out?.close()
            if (u != null) {
                val v = ContentValues()
                v.put(MediaStore.MediaColumns.IS_PENDING, 0)
                a.contentResolver.update(u, v, null, null)
            }
        } catch (e: Exception) {
        }
        out = null
        target = null
        return savedName
    }

    @JavascriptInterface
    @Synchronized
    fun saveAbort() {
        abort()
    }

    private fun abort() {
        try {
            out?.close()
        } catch (e: Exception) {
        }
        val u = target
        if (u != null) {
            try {
                a.contentResolver.delete(u, null, null)
            } catch (e: Exception) {
            }
        }
        out = null
        target = null
    }
}
