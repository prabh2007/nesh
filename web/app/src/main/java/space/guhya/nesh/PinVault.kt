package space.guhya.nesh

import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import java.security.KeyStore
import java.security.MessageDigest
import java.security.SecureRandom
import javax.crypto.KeyGenerator
import javax.crypto.Mac
import javax.crypto.SecretKey
import javax.crypto.SecretKeyFactory
import javax.crypto.spec.PBEKeySpec

object PinVault {
    private const val ALIAS = "nesh_pin_v1"
    private const val ITER = 120000

    private fun hwKey(): SecretKey? = try {
        val ks = KeyStore.getInstance("AndroidKeyStore")
        ks.load(null)
        (ks.getKey(ALIAS, null) as? SecretKey) ?: run {
            val g = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_HMAC_SHA256, "AndroidKeyStore")
            g.init(KeyGenParameterSpec.Builder(ALIAS, KeyProperties.PURPOSE_SIGN).build())
            g.generateKey()
        }
    } catch (e: Exception) {
        null
    }

    private fun derive(pin: String, salt: ByteArray): ByteArray =
        SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(PBEKeySpec(pin.toCharArray(), salt, ITER, 256)).encoded

    private fun seal(dk: ByteArray): ByteArray? = try {
        val k = hwKey() ?: return null
        val m = Mac.getInstance("HmacSHA256")
        m.init(k)
        m.doFinal(dk)
    } catch (e: Exception) {
        null
    }

    fun create(pin: String): String {
        val salt = ByteArray(16)
        SecureRandom().nextBytes(salt)
        val dk = derive(pin, salt)
        val sealed = seal(dk)
        val h = sealed ?: dk
        return "v1:" + (if (sealed != null) "1" else "0") + ":" + Base64.encodeToString(salt, Base64.NO_WRAP) + ":" + Base64.encodeToString(h, Base64.NO_WRAP)
    }

    fun verify(pin: String, stored: String?): Boolean {
        if (stored == null) return false
        return try {
            val p = stored.split(":")
            if (p.size != 4 || p[0] != "v1") return false
            val salt = Base64.decode(p[2], Base64.NO_WRAP)
            val want = Base64.decode(p[3], Base64.NO_WRAP)
            val dk = derive(pin, salt)
            val got = if (p[1] == "1") (seal(dk) ?: return false) else dk
            MessageDigest.isEqual(got, want)
        } catch (e: Exception) {
            false
        }
    }

    fun weak(pin: String): Boolean {
        if (pin.toSet().size == 1) return true
        var up = true
        var down = true
        for (i in 1 until pin.length) {
            if (pin[i] - pin[i - 1] != 1) up = false
            if (pin[i - 1] - pin[i] != 1) down = false
        }
        return up || down
    }
}
