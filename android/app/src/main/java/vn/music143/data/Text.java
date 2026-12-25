package vn.music143.data;

import android.graphics.Color;

import java.text.Normalizer;
import java.util.Locale;

/** Các hàm nhỏ xử lý chữ và màu. */
public final class Text {
    private Text() {}

    /** Bỏ dấu để gõ "dem thanh" vẫn ra "Đêm thánh". */
    public static String fold(String s) {
        return Normalizer.normalize(s, Normalizer.Form.NFD).replaceAll("[\\u0300-\\u036f]", "").replace('đ', 'd').replace('Đ', 'D').toLowerCase(Locale.ROOT);
    }

    /** "Erik Satie" thành "erik-satie", dùng làm địa chỉ trang nghệ sĩ. */
    public static String slug(String s) {
        String r = fold(s).replaceAll("[^a-z0-9]+", "-").replaceAll("^-|-$", "");
        return r.isEmpty() ? "khac" : r;
    }

    public static String clock(double seconds) {
        int t = (int) Math.max(0, seconds);
        return t / 60 + ":" + String.format(Locale.ROOT, "%02d", t % 60);
    }

    public static int color(Object hex) {
        return Color.parseColor(String.valueOf(hex));
    }

    public static String hex(int color) {
        return String.format(Locale.ROOT, "#%06x", color & 0xffffff);
    }

    /** Màu chữ đọc rõ nhất trên nền cho trước. */
    public static int on(int ground) {
        double l = Color.luminance(ground | 0xff000000);
        return 1.05 / (l + 0.05) > (l + 0.05) / 0.058 ? Color.WHITE : 0xff16171d;
    }

    public static int alpha(int color, double a) {
        return (color & 0xffffff) | ((int) Math.round(255 * a) << 24);
    }
}
