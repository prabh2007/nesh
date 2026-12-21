package space.guhya.nesh

import android.animation.ObjectAnimator
import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Typeface
import android.util.TypedValue
import android.view.Gravity
import android.view.HapticFeedbackConstants
import android.view.MotionEvent
import android.view.View
import android.view.ViewGroup
import android.widget.LinearLayout
import android.widget.TextView
import java.security.SecureRandom

class PinPad(ctx: Context, private val onSubmit: (String) -> Unit) : LinearLayout(ctx) {
    private val minLen = 4
    private val maxLen = 12
    private val d = ctx.resources.displayMetrics.density
    private val title = TextView(ctx)
    private val msg = TextView(ctx)
    private val dots = DotsView(ctx)
    private val digitKeys = ArrayList<KeyView>()
    private val allKeys = ArrayList<KeyView>()
    private val sb = StringBuilder()
    private val rnd = SecureRandom()
    private var keySize = 0

    init {
        orientation = VERTICAL
        gravity = Gravity.CENTER_HORIZONTAL
        clipChildren = false
        clipToPadding = false
        title.setTextColor(Color.WHITE)
        title.setTextSize(TypedValue.COMPLEX_UNIT_DIP, 18f)
        title.typeface = Typeface.DEFAULT_BOLD
        title.gravity = Gravity.CENTER
        title.setPadding(px(24), 0, px(24), 0)
        addView(title, LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT))
        val dl = LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, px(28))
        dl.topMargin = px(14)
        dl.bottomMargin = px(4)
        addView(dots, dl)
        msg.setTextColor(0xFFFFB4A9.toInt())
        msg.setTextSize(TypedValue.COMPLEX_UNIT_DIP, 13f)
        msg.gravity = Gravity.CENTER
        msg.minHeight = px(36)
        msg.setPadding(px(24), px(2), px(24), px(2))
        addView(msg, LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT))
        for (r in 0 until 3) {
            val row = newRow()
            for (c in 0 until 3) row.addView(digit())
            addView(row)
        }
        val last = newRow()
        last.addView(action("⌫", "Delete", 0.34f) {
            if (sb.isNotEmpty()) {
                sb.deleteCharAt(sb.length - 1)
                paint()
            }
        })
        last.addView(digit())
        last.addView(action("OK", "Confirm PIN", 0.28f) { submit() })
        addView(last)
        reset()
    }

    private fun px(v: Int): Int = (v * d).toInt()

    private fun newRow(): LinearLayout {
        val r = LinearLayout(context)
        r.orientation = HORIZONTAL
        r.gravity = Gravity.CENTER
        r.clipChildren = false
        return r
    }

    private fun digit(): KeyView {
        val k = KeyView(context, 0.40f)
        k.setOnClickListener {
            if (sb.length < maxLen) {
                sb.append(k.label)
                paint()
            }
        }
        digitKeys.add(k)
        allKeys.add(k)
        k.layoutParams = LayoutParams(px(64), px(64))
        return k
    }

    private fun action(label: String, desc: String, scale: Float, f: () -> Unit): KeyView {
        val k = KeyView(context, scale)
        k.label = label
        k.contentDescription = desc
        k.accent = label == "OK"
        k.setOnClickListener { f() }
        allKeys.add(k)
        k.layoutParams = LayoutParams(px(64), px(64))
        return k
    }

    override fun onMeasure(widthMeasureSpec: Int, heightMeasureSpec: Int) {
        val m = resources.displayMetrics
        val wDp = m.widthPixels / m.density
        val hDp = m.heightPixels / m.density
        val gap = 12f
        val byWidth = (minOf(wDp - 32f, 340f) - gap * 3f) / 3f
        val byHeight = (hDp - 80f - 330f) / 4f
        val ks = px(maxOf(46f, minOf(76f, byWidth, byHeight)).toInt())
        if (ks != keySize) {
            keySize = ks
            val g = px(6)
            for (k in allKeys) {
                val lp = LayoutParams(ks, ks)
                lp.setMargins(g, g, g, g)
                k.layoutParams = lp
            }
        }
        super.onMeasure(widthMeasureSpec, heightMeasureSpec)
    }

    private fun paint() {
        dots.setCount(sb.length, minLen, maxLen)
        if (sb.isNotEmpty()) msg.text = ""
    }

    private fun submit() {
        if (sb.length < minLen) {
            error("Use at least $minLen digits")
            return
        }
        val p = sb.toString()
        wipe()
        onSubmit(p)
    }

    private fun wipe() {
        for (i in 0 until sb.length) sb.setCharAt(i, '0')
        sb.setLength(0)
    }

    fun setTitle(t: String) {
        title.text = t
    }

    fun setMessage(t: String) {
        msg.text = t
    }

    fun error(t: String) {
        msg.text = t
        performHapticFeedback(HapticFeedbackConstants.LONG_PRESS)
        val a = ObjectAnimator.ofFloat(dots, View.TRANSLATION_X, 0f, -14f * d, 14f * d, -10f * d, 10f * d, -5f * d, 0f)
        a.duration = 360
        a.start()
    }

    fun reset() {
        wipe()
        val digits = ('0'..'9').toMutableList()
        for (i in digits.size - 1 downTo 1) {
            val j = rnd.nextInt(i + 1)
            val t = digits[i]
            digits[i] = digits[j]
            digits[j] = t
        }
        for (i in digitKeys.indices) {
            digitKeys[i].label = digits[i].toString()
            digitKeys[i].contentDescription = digits[i].toString()
            digitKeys[i].invalidate()
        }
        paint()
    }

    private inner class DotsView(c: Context) : View(c) {
        private var n = 0
        private var shown = 4
        private val fill = Paint(Paint.ANTI_ALIAS_FLAG)
        private val ring = Paint(Paint.ANTI_ALIAS_FLAG)

        init {
            fill.color = Color.WHITE
            ring.color = 0x88FFFFFF.toInt()
            ring.style = Paint.Style.STROKE
            ring.strokeWidth = 1.6f * d
            importantForAccessibility = IMPORTANT_FOR_ACCESSIBILITY_NO
        }

        fun setCount(count: Int, min: Int, max: Int) {
            n = count
            val s = maxOf(count, min).coerceAtMost(max)
            if (s != shown) {
                shown = s
                requestLayout()
            }
            invalidate()
        }

        override fun onMeasure(w: Int, h: Int) {
            val dot = 11f * d
            val gap = 11f * d
            setMeasuredDimension((shown * dot + (shown - 1) * gap).toInt() + px(4), px(28))
        }

        override fun onDraw(canvas: Canvas) {
            val dot = 11f * d
            val gap = 11f * d
            val total = shown * dot + (shown - 1) * gap
            var x = (width - total) / 2f + dot / 2f
            val y = height / 2f
            for (i in 0 until shown) {
                if (i < n) canvas.drawCircle(x, y, dot / 2f, fill) else canvas.drawCircle(x, y, dot / 2f - ring.strokeWidth / 2f, ring)
                x += dot + gap
            }
        }
    }

    private inner class KeyView(c: Context, private val scale: Float) : View(c) {
        var label: String = ""
        var accent = false
        private val bg = Paint(Paint.ANTI_ALIAS_FLAG)
        private val txt = Paint(Paint.ANTI_ALIAS_FLAG)

        init {
            isClickable = true
            isFocusable = true
            filterTouchesWhenObscured = true
            txt.color = Color.WHITE
            txt.textAlign = Paint.Align.CENTER
            txt.typeface = Typeface.create(Typeface.DEFAULT, Typeface.NORMAL)
        }

        override fun setPressed(pressed: Boolean) {
            if (pressed == isPressed) return
            super.setPressed(pressed)
            animate().scaleX(if (pressed) 0.9f else 1f).scaleY(if (pressed) 0.9f else 1f).setDuration(if (pressed) 50L else 130L).start()
            invalidate()
        }

        override fun onTouchEvent(e: MotionEvent): Boolean {
            when (e.actionMasked) {
                MotionEvent.ACTION_DOWN -> {
                    isPressed = true
                    parent?.requestDisallowInterceptTouchEvent(true)
                    performHapticFeedback(HapticFeedbackConstants.KEYBOARD_TAP)
                }
                MotionEvent.ACTION_MOVE -> {
                    if (e.x < 0 || e.y < 0 || e.x > width || e.y > height) isPressed = false
                }
                MotionEvent.ACTION_UP -> {
                    val was = isPressed
                    isPressed = false
                    if (was) performClick()
                }
                MotionEvent.ACTION_CANCEL -> isPressed = false
            }
            return true
        }

        override fun performClick(): Boolean {
            super.performClick()
            return true
        }

        override fun onDraw(canvas: Canvas) {
            val r = minOf(width, height) / 2f
            bg.color = if (accent) (if (isPressed) 0xFF9CC2FF.toInt() else 0xFF5B8DEF.toInt()) else (if (isPressed) 0x55FFFFFF else 0x24FFFFFF)
            canvas.drawCircle(width / 2f, height / 2f, r, bg)
            txt.textSize = r * 2f * scale
            val fm = txt.fontMetrics
            canvas.drawText(label, width / 2f, height / 2f - (fm.ascent + fm.descent) / 2f, txt)
        }
    }
}
