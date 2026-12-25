package vn.music143.ui;

import android.content.Context;
import android.content.ContextWrapper;
import android.content.res.ColorStateList;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.util.Base64;
import android.view.View;
import android.widget.ImageView;
import android.widget.TextView;

import androidx.activity.ComponentActivity;
import androidx.activity.EdgeToEdge;
import androidx.activity.SystemBarStyle;
import androidx.annotation.ColorRes;
import androidx.annotation.Nullable;
import androidx.core.content.ContextCompat;
import androidx.core.content.res.ResourcesCompat;
import androidx.core.graphics.Insets;
import androidx.core.graphics.drawable.RoundedBitmapDrawable;
import androidx.core.graphics.drawable.RoundedBitmapDrawableFactory;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;

import com.google.android.material.textfield.TextInputLayout;

import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.List;
import java.util.Locale;

import vn.music143.App;
import vn.music143.R;
import vn.music143.dao.Fail;
import vn.music143.dao.FavoriteDao;
import vn.music143.data.Store;
import vn.music143.data.Text;
import vn.music143.model.Song;

/** Small helpers shared by many screens. */
final class Ui {
    private Ui() {}

    static int dp(Context c, float n) {
        return Math.round(n * c.getResources().getDisplayMetrics().density);
    }

    static int color(Context c, @ColorRes int id) {
        return ContextCompat.getColor(c, id);
    }

    static void show(View v, boolean on) {
        v.setVisibility(on ? View.VISIBLE : View.GONE);
    }

    static void tint(ImageView v, int color) {
        v.setImageTintList(ColorStateList.valueOf(color));
    }

    static MainActivity main(Context c) {
        while (!(c instanceof MainActivity)) c = ((ContextWrapper) c).getBaseContext();
        return (MainActivity) c;
    }

    /** Draws edge to edge. Status bar icons follow the app's own theme, not the phone's. */
    static void edge(ComponentActivity a) {
        SystemBarStyle bars = SystemBarStyle.auto(Color.TRANSPARENT, Color.TRANSPARENT, r -> App.dark());
        EdgeToEdge.enable(a, bars, bars);
    }

    /** The app draws edge to edge, so the top has to leave room for the status bar. */
    static void padTop(View v) {
        int top = v.getPaddingTop();
        ViewCompat.setOnApplyWindowInsetsListener(v, (x, all) -> {
            x.setPadding(x.getPaddingLeft(), top + bars(all).top, x.getPaddingRight(), x.getPaddingBottom());
            return all;
        });
        askInsets(v);
    }

    static Insets bars(WindowInsetsCompat all) {
        return all.getInsets(WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout());
    }

    static void askInsets(View v) {
        v.addOnAttachStateChangeListener(new View.OnAttachStateChangeListener() {
            @Override
            public void onViewAttachedToWindow(View x) {
                ViewCompat.requestApplyInsets(x);
            }

            @Override
            public void onViewDetachedFromWindow(View x) {}
        });
    }

    /** The heart button: red once the song is liked. */
    static void like(ImageView b, Song s, @Nullable Integer ink) {
        boolean on = Store.get().likes.contains(s.id);
        b.setImageResource(on ? R.drawable.ic_heart_full : R.drawable.ic_heart);
        tint(b, ink != null ? ink : color(b.getContext(), on ? R.color.like : R.color.muted));
        b.setContentDescription((on ? "Unlike " : "Like ") + s.title);
        b.setOnClickListener(v -> FavoriteDao.toggle(s));
    }

    /** The round profile photo. Without one, it shows the first letter of the name. */
    static void avatar(ImageView v, String name, @Nullable String photo) {
        Bitmap b = null;
        if (photo != null && photo.contains(",")) {
            byte[] data = Base64.decode(photo.substring(photo.indexOf(',') + 1), Base64.DEFAULT);
            b = BitmapFactory.decodeByteArray(data, 0, data.length);
        }
        if (b == null) {
            b = Bitmap.createBitmap(256, 256, Bitmap.Config.ARGB_8888);
            Canvas c = new Canvas(b);
            c.drawColor(color(v.getContext(), R.color.brand));
            Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
            p.setTypeface(ResourcesCompat.getFont(v.getContext(), R.font.phudu_bold));
            p.setTextSize(130);
            p.setTextAlign(Paint.Align.CENTER);
            p.setColor(color(v.getContext(), R.color.on_brand));
            c.drawText(name.isEmpty() ? "?" : name.substring(0, name.offsetByCodePoints(0, 1)).toUpperCase(Locale.ROOT), 128, 128 - (p.ascent() + p.descent()) / 2, p);
        }
        RoundedBitmapDrawable d = RoundedBitmapDrawableFactory.create(v.getResources(), b);
        d.setCircular(true);
        v.setImageDrawable(d);
    }

    static String ago(long at) {
        long min = Math.max(0, (System.currentTimeMillis() - at) / 60000);
        if (min < 1) return "Just now";
        if (min < 60) return Text.many(min, "minute") + " ago";
        if (min < 1440) return Text.many(min / 60, "hour") + " ago";
        if (min < 2880) return "Yesterday";
        if (min < 1440 * 30) return Text.many(min / 1440, "day") + " ago";
        return new SimpleDateFormat("MMM d, yyyy", Locale.ENGLISH).format(new Date(at));
    }

    static String length(List<Song> songs) {
        double sum = 0;
        for (Song s : songs) sum += s.duration;
        long min = Math.round(sum / 60);
        return min < 1 ? "under 1 min" : min < 60 ? min + " min" : min / 60 + " hr " + min % 60 + " min";
    }

    /* ---------- Fields ---------- */

    static String text(TextInputLayout box) {
        return box.getEditText().getText().toString();
    }

    /** Each error shows under its own field. General errors show on a line of their own. */
    static void fail(@Nullable Fail f, TextView common, Object... boxes) {
        boolean shown = f == null;
        for (int i = 0; i < boxes.length; i += 2) {
            TextInputLayout box = (TextInputLayout) boxes[i + 1];
            boolean here = f != null && f.field == boxes[i];
            box.setError(here ? f.text : null);
            if (!here) box.setErrorEnabled(false);
            if (here) box.requestFocus();
            shown |= here;
        }
        common.setText(shown ? "" : f.text);
        show(common, !shown);
    }
}
