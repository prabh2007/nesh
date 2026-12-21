package space.guhya.nesh

import android.content.Context
import java.io.ByteArrayOutputStream
import java.io.DataInputStream
import java.io.DataOutputStream
import java.io.File
import java.io.FileInputStream
import java.io.FileOutputStream
import java.io.RandomAccessFile
import java.nio.ByteBuffer
import java.security.MessageDigest
import java.security.SecureRandom
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.atomic.AtomicInteger
import javax.crypto.Cipher
import javax.crypto.spec.GCMParameterSpec
import javax.crypto.spec.SecretKeySpec

object Vault {
    private const val DIR = "nzv"
    private val MAGIC = byteArrayOf(0x4E, 0x5A, 0x56, 0x32)
    private const val CHUNK = 262144
    private val rnd = SecureRandom()
    private val ids = AtomicInteger(1)
    private val writers = ConcurrentHashMap<Int, Writer>()
    private val readers = ConcurrentHashMap<Int, Reader>()

    private fun hex(b: ByteArray, n: Int): String {
        val sb = StringBuilder()
        for (i in 0 until n) sb.append(String.format("%02x", b[i]))
        return sb.toString()
    }

    private fun sha(s: String): ByteArray = MessageDigest.getInstance("SHA-256").digest(s.toByteArray(Charsets.UTF_8))

    private fun roomDir(ctx: Context, room: String): File = File(File(ctx.filesDir, DIR), hex(sha("r|$room"), 8))

    private fun fileFor(ctx: Context, room: String, id: String): File = File(roomDir(ctx, room), hex(sha("f|$room|$id"), 16) + ".nz")

    private fun aad(room: String, id: String, expiry: Long): ByteArray = sha("a|$room|$id|$expiry")

    private fun chunkAad(base: ByteArray, idx: Int, last: Boolean): ByteArray {
        val bb = ByteBuffer.allocate(base.size + 5)
        bb.put(base)
        bb.putInt(idx)
        bb.put(if (last) 1.toByte() else 0.toByte())
        return bb.array()
    }

    private fun gcm(mode: Int, key: SecretKeySpec, iv: ByteArray, aad: ByteArray): Cipher {
        val c = Cipher.getInstance("AES/GCM/NoPadding")
        c.init(mode, key, GCMParameterSpec(128, iv))
        c.updateAAD(aad)
        return c
    }

    private class Writer(val tmp: File, val dest: File, val dek: SecretKeySpec, val base: ByteArray, val out: DataOutputStream) {
        var idx = 0
        val buf = ByteArrayOutputStream()
        var dead = false

        fun record(data: ByteArray, off: Int, len: Int, last: Boolean) {
            val iv = ByteArray(12)
            rnd.nextBytes(iv)
            val c = gcm(Cipher.ENCRYPT_MODE, dek, iv, chunkAad(base, idx, last))
            val ct = c.doFinal(data, off, len)
            out.writeInt(ct.size)
            out.write(iv)
            out.write(ct)
            idx++
        }
    }

    private class Reader(val inp: DataInputStream, val dek: SecretKeySpec, val base: ByteArray, val size: Long, var pos: Long) {
        var idx = 0
        var done = false
    }

    @Synchronized
    fun begin(ctx: Context, room: String, id: String, expiry: Long): Int {
        val mk = Seal.master(ctx) ?: return -1
        return try {
            val dest = fileFor(ctx, room, id)
            dest.parentFile?.mkdirs()
            val tmp = File(dest.parentFile, dest.name + ".tmp")
            val dekBytes = ByteArray(32)
            rnd.nextBytes(dekBytes)
            val dek = SecretKeySpec(dekBytes, "AES")
            val base = aad(room, id, expiry)
            val wiv = ByteArray(12)
            rnd.nextBytes(wiv)
            val wrapped = gcm(Cipher.ENCRYPT_MODE, mk, wiv, base).doFinal(dekBytes)
            val out = DataOutputStream(FileOutputStream(tmp).buffered(65536))
            out.write(MAGIC)
            out.writeLong(expiry)
            out.writeShort(wiv.size + wrapped.size)
            out.write(wiv)
            out.write(wrapped)
            val h = ids.getAndIncrement()
            writers[h] = Writer(tmp, dest, dek, base, out)
            h
        } catch (e: Exception) {
            -1
        }
    }

    fun chunk(h: Int, data: ByteArray): Boolean {
        val w = writers[h] ?: return false
        synchronized(w) {
            return try {
                if (w.dead) return false
                var off = 0
                while (off < data.size) {
                    val take = minOf(CHUNK - w.buf.size(), data.size - off)
                    w.buf.write(data, off, take)
                    off += take
                    if (w.buf.size() >= CHUNK) {
                        val b = w.buf.toByteArray()
                        w.record(b, 0, b.size, false)
                        w.buf.reset()
                    }
                }
                true
            } catch (e: Exception) {
                w.dead = true
                false
            }
        }
    }

    fun end(h: Int): Boolean {
        val w = writers.remove(h) ?: return false
        synchronized(w) {
            return try {
                if (w.dead) throw IllegalStateException()
                val b = w.buf.toByteArray()
                w.record(b, 0, b.size, true)
                w.out.flush()
                w.out.close()
                if (w.dest.exists()) w.dest.delete()
                w.tmp.renameTo(w.dest)
            } catch (e: Exception) {
                try {
                    w.out.close()
                } catch (x: Exception) {
                }
                w.tmp.delete()
                false
            }
        }
    }

    fun abort(h: Int) {
        val w = writers.remove(h) ?: return
        synchronized(w) {
            try {
                w.out.close()
            } catch (e: Exception) {
            }
            w.tmp.delete()
        }
    }

    fun has(ctx: Context, room: String, id: String): Boolean {
        val f = fileFor(ctx, room, id)
        if (!f.isFile) return false
        val exp = expiryOf(f)
        if (exp < 0) {
            f.delete()
            return false
        }
        if (exp > 0 && System.currentTimeMillis() > exp) {
            f.delete()
            return false
        }
        return true
    }

    private fun expiryOf(f: File): Long {
        return try {
            RandomAccessFile(f, "r").use { r ->
                val m = ByteArray(4)
                r.readFully(m)
                if (!m.contentEquals(MAGIC)) -1L else r.readLong()
            }
        } catch (e: Exception) {
            -1L
        }
    }

    @Synchronized
    fun open(ctx: Context, room: String, id: String): Int {
        val mk = Seal.master(ctx) ?: return -1
        if (!has(ctx, room, id)) return -1
        val f = fileFor(ctx, room, id)
        return try {
            val inp = DataInputStream(FileInputStream(f).buffered(65536))
            val m = ByteArray(4)
            inp.readFully(m)
            if (!m.contentEquals(MAGIC)) {
                inp.close()
                return -1
            }
            val exp = inp.readLong()
            val wl = inp.readUnsignedShort()
            if (wl < 28 || wl > 128) {
                inp.close()
                return -1
            }
            val wb = ByteArray(wl)
            inp.readFully(wb)
            val base = aad(room, id, exp)
            val iv = wb.copyOfRange(0, 12)
            val dekBytes = gcm(Cipher.DECRYPT_MODE, mk, iv, base).doFinal(wb, 12, wb.size - 12)
            val h = ids.getAndIncrement()
            readers[h] = Reader(inp, SecretKeySpec(dekBytes, "AES"), base, f.length(), (4 + 8 + 2 + wl).toLong())
            h
        } catch (e: Exception) {
            -1
        }
    }

    fun next(h: Int): ByteArray? {
        val r = readers[h] ?: return null
        synchronized(r) {
            if (r.done) return ByteArray(0)
            return try {
                val n = r.inp.readInt()
                if (n < 16 || n > CHUNK + 64) throw IllegalStateException()
                val iv = ByteArray(12)
                r.inp.readFully(iv)
                val ct = ByteArray(n)
                r.inp.readFully(ct)
                r.pos += 16L + n
                val last = r.pos >= r.size
                val plain = gcm(Cipher.DECRYPT_MODE, r.dek, iv, chunkAad(r.base, r.idx, last)).doFinal(ct)
                r.idx++
                if (last) r.done = true
                plain
            } catch (e: Exception) {
                r.done = true
                null
            }
        }
    }

    fun close(h: Int) {
        val r = readers.remove(h) ?: return
        try {
            r.inp.close()
        } catch (e: Exception) {
        }
    }

    fun del(ctx: Context, room: String, id: String) {
        try {
            fileFor(ctx, room, id).delete()
        } catch (e: Exception) {
        }
    }

    fun delRoom(ctx: Context, room: String) {
        try {
            roomDir(ctx, room).deleteRecursively()
        } catch (e: Exception) {
        }
    }

    fun wipeAll(ctx: Context) {
        try {
            File(ctx.filesDir, DIR).deleteRecursively()
        } catch (e: Exception) {
        }
    }

    fun usage(ctx: Context): Long {
        var t = 0L
        try {
            File(ctx.filesDir, DIR).walkTopDown().forEach { if (it.isFile) t += it.length() }
        } catch (e: Exception) {
        }
        return t
    }

    fun sweep(ctx: Context) {
        try {
            val root = File(ctx.filesDir, DIR)
            val now = System.currentTimeMillis()
            for (d in root.listFiles() ?: return) {
                if (!d.isDirectory) continue
                for (f in d.listFiles() ?: continue) {
                    if (f.name.endsWith(".tmp")) {
                        if (now - f.lastModified() > 600000L) f.delete()
                        continue
                    }
                    val exp = expiryOf(f)
                    if (exp < 0 || (exp > 0 && now > exp)) f.delete()
                }
                if ((d.listFiles()?.size ?: 0) == 0) d.delete()
            }
        } catch (e: Exception) {
        }
    }
}
