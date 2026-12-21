package space.guhya.nesh

import android.webkit.JavascriptInterface

class WatchBridge(private val s: KeepAliveService) {
    @JavascriptInterface
    fun hit(n: Int) {
        s.onHit(n)
    }

    @JavascriptInterface
    fun idle() {
        s.onIdle()
    }

    @JavascriptInterface
    fun lastClosed(): Long = Prefs(s).lastClosed

    @JavascriptInterface
    fun seal(x: String): String = Seal.seal(s, x)

    @JavascriptInterface
    fun open(x: String): String? = Seal.open(s, x)
}
