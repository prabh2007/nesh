package space.guhya.nesh

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import java.security.KeyStore
import java.security.SecureRandom
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec
import javax.crypto.spec.SecretKeySpec

object Seal {
    private const val ALIAS = "nesh_store_v2"
    private const val PREF = "nesh_seal"
    private const val SLOT = "mk"
    const val MARK = "nz1:"

    private val rnd = SecureRandom()
    private var mk: SecretKeySpec? = null

    private fun hwKey(): SecretKey? {
        var exists = false
        for (attempt in 0 until 3) {
            try {
                val ks = KeyStore.getInstance("AndroidKeyStore")
                ks.load(null)
                val have = ks.getKey(ALIAS, null) as? SecretKey
                if (have != null) return have
                exists = ks.containsAlias(ALIAS)
                if (!exists) break
            } catch (e: Exception) {
                exists = true
            }
            try {
                Thread.sleep(80)
            } catch (e: InterruptedException) {
            }
        }
        if (exists) return null
        for (strong in booleanArrayOf(true, false)) {
            try {
                val b = KeyGenParameterSpec.Builder(ALIAS, KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
                    .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                    .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                    .setKeySize(256)
                if (strong) b.setIsStrongBoxBacked(true)
                val g = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore")
                g.init(b.build())
                return g.generateKey()
            } catch (e: Exception) {
            }
        }
        return null
    }

    @Synchronized
    fun master(ctx: Context): SecretKeySpec? {
        mk?.let { return it }
        val sp = ctx.applicationContext.getSharedPreferences(PREF, Context.MODE_PRIVATE)
        val wrap = hwKey() ?: return null
        val saved = sp.getString(SLOT, null)
        if (saved != null) {
            for (attempt in 0 until 3) {
                try {
                    val raw = Base64.decode(saved, Base64.NO_WRAP)
                    val c = Cipher.getInstance("AES/GCM/NoPadding")
                    c.init(Cipher.DECRYPT_MODE, wrap, GCMParameterSpec(128, raw, 0, 12))
                    val k = SecretKeySpec(c.doFinal(raw, 12, raw.size - 12), "AES")
                    mk = k
                    return k
                } catch (e: Exception) {
                    try {
                        Thread.sleep(80)
                    } catch (x: InterruptedException) {
                    }
                }
            }
        }
        return try {
            val fresh = ByteArray(32)
            rnd.nextBytes(fresh)
            val c = Cipher.getInstance("AES/GCM/NoPadding")
            c.init(Cipher.ENCRYPT_MODE, wrap)
            val ct = c.doFinal(fresh)
            val out = c.iv + ct
            sp.edit().putString(SLOT, Base64.encodeToString(out, Base64.NO_WRAP)).commit()
            val k = SecretKeySpec(fresh, "AES")
            mk = k
            k
        } catch (e: Exception) {
            null
        }
    }

    fun seal(ctx: Context, plain: String): String {
        val k = master(ctx) ?: return plain
        return try {
            val iv = ByteArray(12)
            rnd.nextBytes(iv)
            val c = Cipher.getInstance("AES/GCM/NoPadding")
            c.init(Cipher.ENCRYPT_MODE, k, GCMParameterSpec(128, iv))
            MARK + Base64.encodeToString(iv + c.doFinal(plain.toByteArray(Charsets.UTF_8)), Base64.NO_WRAP)
        } catch (e: Exception) {
            plain
        }
    }

    fun open(ctx: Context, s: String): String? {
        if (!s.startsWith(MARK)) return s
        val k = master(ctx) ?: return null
        return try {
            val raw = Base64.decode(s.substring(MARK.length), Base64.NO_WRAP)
            val c = Cipher.getInstance("AES/GCM/NoPadding")
            c.init(Cipher.DECRYPT_MODE, k, GCMParameterSpec(128, raw, 0, 12))
            String(c.doFinal(raw, 12, raw.size - 12), Charsets.UTF_8)
        } catch (e: Exception) {
            null
        }
    }

    @Synchronized
    fun forget(ctx: Context) {
        mk = null
        try {
            ctx.applicationContext.getSharedPreferences(PREF, Context.MODE_PRIVATE).edit().clear().commit()
        } catch (e: Exception) {
        }
        try {
            val ks = KeyStore.getInstance("AndroidKeyStore")
            ks.load(null)
            ks.deleteEntry(ALIAS)
        } catch (e: Exception) {
        }
    }
}
