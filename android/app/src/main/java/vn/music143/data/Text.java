package vn.music143.data;

import android.graphics.Color;

import java.text.Normalizer;
import java.util.Locale;

/** Small helpers for text and colours. */
public final class Text {
    private Text() {}

    /** Drops accents, so typing "fur elise" still finds "Für Elise". */
    public static String fold(String s) {
        return Normalizer.normalize(s, Normalizer.Form.NFD).replaceAll("[\\u0300-\\u036f]", "").replace('\u0111', 'd').replace('\u0110', 'D').toLowerCase(Locale.ROOT);
    }

    /** Turns "Erik Satie" into "erik-satie", used as the address of the artist page. */
    public static String slug(String s) {
        String r = fold(s).replaceAll("[^a-z0-9]+", "-").replaceAll("^-|-$", "");
        return r.isEmpty() ? "other" : r;
    }

    /** 1 song, 2 songs, 1,200 songs. */
    public static String many(long n, String what) {
        return String.format(Locale.ENGLISH, "%,d %s%s", n, what, n == 1 ? "" : "s");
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

    /** The text colour that reads best on a given background. */
    public static int on(int ground) {
        double l = Color.luminance(ground | 0xff000000);
        return 1.05 / (l + 0.05) > (l + 0.05) / 0.058 ? Color.WHITE : 0xff16171d;
    }

    public static int alpha(int color, double a) {
        return (color & 0xffffff) | ((int) Math.round(255 * a) << 24);
    }
}
