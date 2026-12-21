package space.guhya.nesh

import android.content.Context
import android.content.SharedPreferences

class Prefs(context: Context) {
    private val sp: SharedPreferences = context.getSharedPreferences("nesh_native", Context.MODE_PRIVATE)

    var appLock: Boolean
        get() = sp.getBoolean("appLock", false)
        set(v) { sp.edit().putBoolean("appLock", v).apply() }

    var secure: Boolean
        get() = sp.getBoolean("secure", true)
        set(v) { sp.edit().putBoolean("secure", v).apply() }

    var keepAlive: Boolean
        get() = sp.getBoolean("keepAlive", true)
        set(v) { sp.edit().putBoolean("keepAlive", v).apply() }

    var notifAsked: Boolean
        get() = sp.getBoolean("notifAsked", false)
        set(v) { sp.edit().putBoolean("notifAsked", v).apply() }

    var barColor: Int
        get() = sp.getInt("barColor", 0)
        set(v) { sp.edit().putInt("barColor", v).apply() }

    var barDark: Boolean
        get() = sp.getBoolean("barDark", false)
        set(v) { sp.edit().putBoolean("barDark", v).apply() }

    var bgAlerts: Boolean
        get() = sp.getBoolean("bgAlerts", true)
        set(v) { sp.edit().putBoolean("bgAlerts", v).apply() }

    var lockFast: Boolean
        get() = sp.getBoolean("lockFast", false)
        set(v) { sp.edit().putBoolean("lockFast", v).apply() }

    var clipClear: Boolean
        get() = sp.getBoolean("clipClear", true)
        set(v) { sp.edit().putBoolean("clipClear", v).apply() }

    var lastClosed: Long
        get() = sp.getLong("lastClosed", 0L)
        set(v) { sp.edit().putLong("lastClosed", v).apply() }

    var autoSave: Boolean
        get() = sp.getBoolean("autoSave", false)
        set(v) { sp.edit().putBoolean("autoSave", v).apply() }

    var pinData: String?
        get() = sp.getString("pinData", null)
        set(v) { if (v == null) sp.edit().remove("pinData").apply() else sp.edit().putString("pinData", v).apply() }

    var duressData: String?
        get() = sp.getString("duressData", null)
        set(v) { if (v == null) sp.edit().remove("duressData").apply() else sp.edit().putString("duressData", v).apply() }

    var hideA11y: Boolean
        get() = sp.getBoolean("hideA11y", true)
        set(v) { sp.edit().putBoolean("hideA11y", v).apply() }

    var shakeLock: Boolean
        get() = sp.getBoolean("shakeLock", false)
        set(v) { sp.edit().putBoolean("shakeLock", v).apply() }

    var pinFails: Int
        get() = sp.getInt("pinFails", 0)
        set(v) { sp.edit().putInt("pinFails", v).apply() }

    var pinUntil: Long
        get() = sp.getLong("pinUntil", 0L)
        set(v) { sp.edit().putLong("pinUntil", v).apply() }

    var pinWipe: Boolean
        get() = sp.getBoolean("pinWipe", false)
        set(v) { sp.edit().putBoolean("pinWipe", v).apply() }

    var bioUnlock: Boolean
        get() = sp.getBoolean("bioUnlock", true)
        set(v) { sp.edit().putBoolean("bioUnlock", v).apply() }

    var scrKb: Boolean
        get() = sp.getBoolean("scrKb", false)
        set(v) { sp.edit().putBoolean("scrKb", v).apply() }

    var guard: String
        get() = sp.getString("guard", "") ?: ""
        set(v) { sp.edit().putString("guard", v).apply() }

    fun logGuard(kind: String) {
        val cur = guard.split(";").filter { it.isNotBlank() }
        val next = (cur + (System.currentTimeMillis().toString() + "," + kind)).takeLast(40)
        guard = next.joinToString(";")
    }
}
