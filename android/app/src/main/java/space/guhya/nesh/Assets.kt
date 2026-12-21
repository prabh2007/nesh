package space.guhya.nesh

import android.content.res.AssetManager
import android.net.Uri
import android.webkit.WebResourceResponse
import java.io.ByteArrayInputStream
import java.io.IOException

object Assets {
    private val types = mapOf(
        "html" to "text/html",
        "js" to "application/javascript",
        "css" to "text/css",
        "svg" to "image/svg+xml",
        "png" to "image/png",
        "webp" to "image/webp",
        "jpg" to "image/jpeg",
        "woff2" to "font/woff2",
        "json" to "application/json",
        "txt" to "text/plain"
    )

    private val headers = mapOf(
        "Cache-Control" to "no-cache",
        "Referrer-Policy" to "no-referrer",
        "X-Content-Type-Options" to "nosniff"
    )

    fun serve(am: AssetManager, uri: Uri): WebResourceResponse {
        var path = (uri.path ?: "/").trimStart('/')
        if (path.isEmpty() || path.endsWith("/")) path += "index.html"
        if (path.contains("..") || path.contains("\\")) return notFound()
        val ext = path.substringAfterLast('.', "").lowercase()
        val mime = types[ext] ?: return notFound()
        val text = mime.startsWith("text/") || mime == "application/javascript" || mime == "application/json" || mime == "image/svg+xml"
        return try {
            val res = WebResourceResponse(mime, if (text) "utf-8" else null, am.open(path))
            res.responseHeaders = headers
            res
        } catch (e: IOException) {
            notFound()
        }
    }

    private fun notFound(): WebResourceResponse =
        WebResourceResponse("text/plain", "utf-8", 404, "Not Found", headers, ByteArrayInputStream(ByteArray(0)))
}
