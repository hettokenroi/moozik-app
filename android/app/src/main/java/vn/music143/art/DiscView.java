package vn.music143.art;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.RectF;
import android.util.AttributeSet;
import android.view.MotionEvent;
import android.view.View;

import androidx.annotation.Nullable;

import java.util.List;

import vn.music143.data.Text;
import vn.music143.model.Song;

/** The disc of a whole song. It spins while playing, notes light up as they sound, and it can be turned by hand to seek. */
public class DiscView extends View {
    public interface Deck {
        /** The current position, in seconds. */
        double now();

        boolean playing();

        void seek(double seconds);
    }

    private final Paint fill = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint stroke = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final RectF box = new RectF();
    private Song song;
    private List<Art.Mark> marks;
    private Deck deck;
    private float grabbed = Float.NaN;
    private double target;

    public DiscView(Context c, @Nullable AttributeSet a) {
        super(c, a);
        stroke.setStyle(Paint.Style.STROKE);
        stroke.setStrokeCap(Paint.Cap.ROUND);
    }

    public void show(Song s) {
        if (song == s) return;
        song = s;
        marks = Art.marks(s, true);
        invalidate();
    }

    /** Connects to the player. Without it the disc stays still and is only decoration. */
    public void connect(Deck d) {
        deck = d;
        invalidate();
    }

    @Override
    protected void onDraw(Canvas c) {
        if (song == null) return;
        double t = deck == null ? 0 : Float.isNaN(grabbed) ? deck.now() : target;
        float scale = Math.min(getWidth(), getHeight()) / 100f;
        c.translate((getWidth() - 100 * scale) / 2, (getHeight() - 100 * scale) / 2);
        c.scale(scale, scale);
        c.rotate((float) (-360 * t / song.duration), 50, 50);
        disc(c, 50, song.colors[1]);
        int ink = song.colors[0];
        for (Art.Mark m : marks) {
            stroke.setColor(deck == null || t < m.from ? ink : t < m.to ? song.colors[2] : Text.alpha(ink, 0.38));
            Art.draw(c, m, stroke, box);
        }
        disc(c, 10, song.colors[2]);
        disc(c, 1.6f, ink);
        if (deck != null && deck.playing()) postInvalidateOnAnimation();
    }

    private void disc(Canvas c, float r, int color) {
        fill.setColor(color);
        c.drawCircle(50, 50, r, fill);
    }

    private float angle(MotionEvent e) {
        return (float) Math.toDegrees(Math.atan2(e.getY() - getHeight() / 2f, e.getX() - getWidth() / 2f));
    }

    @Override
    public boolean onTouchEvent(MotionEvent e) {
        if (deck == null || song == null) return super.onTouchEvent(e);
        switch (e.getActionMasked()) {
            case MotionEvent.ACTION_DOWN:
                getParent().requestDisallowInterceptTouchEvent(true);
                target = deck.now();
                grabbed = angle(e);
                return true;
            case MotionEvent.ACTION_MOVE: {
                float a = angle(e);
                float turn = (a - grabbed + 540) % 360 - 180;
                target = Math.max(0, Math.min(song.duration - 0.1, target - turn / 360 * song.duration));
                grabbed = a;
                invalidate();
                return true;
            }
            case MotionEvent.ACTION_UP:
                deck.seek(target);
                performClick();
                // fall through
            case MotionEvent.ACTION_CANCEL:
                grabbed = Float.NaN;
                invalidate();
                return true;
            default:
                return super.onTouchEvent(e);
        }
    }

    @Override
    public boolean performClick() {
        return super.performClick();
    }
}
