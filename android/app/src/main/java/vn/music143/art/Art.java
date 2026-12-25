package vn.music143.art;

import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RectF;

import java.util.ArrayList;
import java.util.List;
import java.util.TreeSet;

import vn.music143.data.Groups;
import vn.music143.model.Song;
import vn.music143.model.SongGroup;

/**
 * Draws covers and discs from the score itself: the angle is the time, the radius is the pitch, the arc length is the note length.
 * Songs without a score (files added by people) are drawn from how loud the sound is. All sizes are for a 100 x 100 frame.
 */
public final class Art {
    private Art() {}

    /** One stroke, lit from second {@code from} to second {@code to}. */
    static final class Mark {
        double from, to;
        float width;
        /** An arc: radius, start angle, sweep. */
        float r, start, sweep;
        /** Or a straight line, when the song has no score. */
        float[] line;
    }

    private static final Paint FILL = new Paint(Paint.ANTI_ALIAS_FLAG);

    private static Paint stroke(int color) {
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        p.setStyle(Paint.Style.STROKE);
        p.setStrokeCap(Paint.Cap.ROUND);
        p.setStrokeJoin(Paint.Join.ROUND);
        p.setColor(color);
        return p;
    }

    /** {@code whole}: draw the whole song, for the disc. Otherwise only the first few notes, for a small cover. */
    static List<Mark> marks(Song song, boolean whole) {
        List<Mark> list = new ArrayList<>();
        if (song.notes != null && song.notes.length > 0) {
            int n = whole ? song.notes.length : Math.min(20, song.notes.length);
            double t0 = whole ? 0 : song.notes[0][0];
            double t1 = whole ? song.duration : 0;
            TreeSet<Double> set = new TreeSet<>();
            for (int i = 0; i < n; i++) {
                set.add(song.notes[i][2]);
                if (!whole) t1 = Math.max(t1, song.notes[i][0] + song.notes[i][1]);
            }
            List<Double> tones = new ArrayList<>(set);
            float w = whole ? 2.1f : 5;
            float r0 = whole ? 17 : 15;
            float r1 = whole ? 46 : 43;
            for (int i = 0; i < n; i++) {
                double[] note = song.notes[i];
                Mark m = new Mark();
                m.r = r0 + (r1 - r0) * tones.indexOf(note[2]) / Math.max(1, tones.size() - 1);
                double cap = Math.toDegrees(w / m.r) * 0.62;
                double a = -90 + 360 * (note[0] - t0) / (t1 - t0) + cap / 2;
                m.start = (float) a;
                m.sweep = (float) Math.max(0.4, 360 * note[1] / (t1 - t0) - cap * 1.25);
                m.width = w;
                m.from = note[0];
                m.to = note[0] + note[1];
                list.add(m);
            }
            return list;
        }
        int n = whole ? Math.max(32, song.peaks.length) : 32;
        for (int i = 0; i < n; i++) {
            float v = song.peaks.length == 0 ? 0.3f : 0;
            for (int k = i * song.peaks.length / n; k < Math.max(i * song.peaks.length / n + 1, (i + 1) * song.peaks.length / n) && k < song.peaks.length; k++) v = Math.max(v, song.peaks[k]);
            double a = Math.toRadians(-90 + 360 * (i + 0.5) / n);
            float h = 1 + v * 13.5f;
            Mark m = new Mark();
            m.line = new float[]{point(31 - h, a, true), point(31 - h, a, false), point(31 + h, a, true), point(31 + h, a, false)};
            m.width = whole ? 0.75f : 3;
            m.from = song.duration * i / n;
            m.to = song.duration * (i + 1) / n;
            list.add(m);
        }
        return list;
    }

    private static float point(float r, double angle, boolean x) {
        return (float) (50 + r * (x ? Math.cos(angle) : Math.sin(angle)));
    }

    static void draw(Canvas c, Mark m, Paint p, RectF box) {
        p.setStrokeWidth(m.width);
        if (m.line != null) {
            c.drawLine(m.line[0], m.line[1], m.line[2], m.line[3], p);
        } else {
            box.set(50 - m.r, 50 - m.r, 50 + m.r, 50 + m.r);
            c.drawArc(box, m.start, m.sweep, false, p);
        }
    }

    private static void circle(Canvas c, float r, int color) {
        FILL.setColor(color);
        c.drawCircle(50, 50, r, FILL);
    }

    private static void cover(Canvas c, Song song) {
        c.drawColor(song.colors[0]);
        Paint p = stroke(song.colors[1]);
        RectF box = new RectF();
        for (Mark m : marks(song, false)) draw(c, m, p, box);
        circle(c, 6, song.colors[2]);
    }

    private static Bitmap square(int px) {
        return Bitmap.createBitmap(px, px, Bitmap.Config.ARGB_8888);
    }

    private static Canvas canvas(Bitmap b) {
        Canvas c = new Canvas(b);
        c.scale(b.getWidth() / 100f, b.getWidth() / 100f);
        return c;
    }

    public static Bitmap cover(Song song, int px) {
        Bitmap b = square(px);
        cover(canvas(b), song);
        return b;
    }

    public static Bitmap cover(SongGroup g, int px) {
        if (g.sign == null && !(g.mosaic && g.songs.size() >= 4) && g.face != null) return cover(g.face, px);
        Bitmap b = square(px);
        Canvas c = canvas(b);
        if (g.sign != null) {
            int[] colors = g.sign.equals("heart") ? Groups.LIKES : Groups.MINE;
            c.drawColor(colors[0]);
            if (g.sign.equals("heart")) heart(c, colors[1]);
            else arrow(c, colors[1]);
        } else if (g.face == null) {
            c.drawColor(0xff343743);
            Paint p = stroke(0xffa7aab6);
            p.setStrokeWidth(2);
            for (float r : new float[]{32, 18, 4}) c.drawCircle(50, 50, r, p);
        } else {
            for (int i = 0; i < 4; i++) {
                c.save();
                c.translate(i % 2 * 50, i / 2 * 50);
                c.scale(0.5f, 0.5f);
                c.clipRect(0, 0, 100, 100);
                cover(c, g.songs.get(i));
                c.restore();
            }
        }
        return b;
    }

    private static void heart(Canvas c, int color) {
        Path p = new Path();
        p.moveTo(50, 74);
        p.lineTo(28.6f, 53.2f);
        p.rCubicTo(-6.6f, -6.5f, -6.6f, -16.9f, 0, -23.3f);
        p.rCubicTo(6, -5.8f, 15.4f, -5.4f, 21.4f, 0.9f);
        p.rCubicTo(6, -6.3f, 15.4f, -6.7f, 21.4f, -0.9f);
        p.rCubicTo(6.6f, 6.4f, 6.6f, 16.8f, 0, 23.3f);
        p.close();
        FILL.setColor(color);
        c.drawPath(p, FILL);
    }

    private static void arrow(Canvas c, int color) {
        Paint p = stroke(color);
        p.setStrokeWidth(6.5f);
        Path a = new Path();
        a.moveTo(50, 60);
        a.lineTo(50, 28);
        a.moveTo(37, 40);
        a.lineTo(50, 27);
        a.lineTo(63, 40);
        a.moveTo(28, 58);
        a.lineTo(28, 68);
        a.quadTo(28, 73, 33, 73);
        a.lineTo(67, 73);
        a.quadTo(72, 73, 72, 68);
        a.lineTo(72, 58);
        c.drawPath(a, p);
    }
}
