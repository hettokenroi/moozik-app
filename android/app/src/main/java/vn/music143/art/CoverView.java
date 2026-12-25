package vn.music143.art;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.Outline;
import android.util.AttributeSet;
import android.util.LruCache;
import android.view.View;
import android.view.ViewOutlineProvider;

import androidx.annotation.Nullable;
import androidx.appcompat.widget.AppCompatImageView;

import vn.music143.model.Song;
import vn.music143.model.SongGroup;

/** A square cover with rounded corners, or a round one for artists. */
public class CoverView extends AppCompatImageView {
    private static final LruCache<String, Bitmap> CACHE = new LruCache<String, Bitmap>(12 * 1024) {
        @Override
        protected int sizeOf(String key, Bitmap b) {
            return b.getByteCount() / 1024;
        }
    };
    private boolean round;

    public CoverView(Context c, @Nullable AttributeSet a) {
        super(c, a);
        setScaleType(ScaleType.CENTER_CROP);
        setImportantForAccessibility(IMPORTANT_FOR_ACCESSIBILITY_NO);
        setClipToOutline(true);
        setOutlineProvider(new ViewOutlineProvider() {
            @Override
            public void getOutline(View v, Outline o) {
                float dp = v.getResources().getDisplayMetrics().density;
                o.setRoundRect(0, 0, v.getWidth(), v.getHeight(), round ? v.getWidth() / 2f : Math.min(10 * dp, v.getWidth() * 0.12f));
            }
        });
    }

    private int px() {
        int w = getLayoutParams() == null ? 0 : getLayoutParams().width;
        return w > 0 ? Math.min(512, w) : 384;
    }

    public void show(Song s) {
        setRound(false);
        String key = s.id + "@" + px();
        Bitmap b = CACHE.get(key);
        if (b == null) CACHE.put(key, b = Art.cover(s, px()));
        setImageBitmap(b);
    }

    public void show(SongGroup g) {
        if (g.sign == null && g.face != null && !(g.mosaic && g.songs.size() >= 4)) show(g.face);
        else setImageBitmap(Art.cover(g, px()));
        setRound(g.round);
    }

    private void setRound(boolean r) {
        if (round == r) return;
        round = r;
        invalidateOutline();
    }
}
