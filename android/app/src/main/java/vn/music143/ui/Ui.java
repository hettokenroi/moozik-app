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
import vn.music143.dao.FavoriteDao;
import vn.music143.dao.Fail;
import vn.music143.data.Store;
import vn.music143.model.Song;

/** Các việc nhỏ dùng chung cho nhiều màn hình. */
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

    /** Vẽ tràn cả màn hình, biểu tượng trên thanh trạng thái theo giao diện tối hay sáng của app chứ không theo máy. */
    static void edge(ComponentActivity a) {
        SystemBarStyle bars = SystemBarStyle.auto(Color.TRANSPARENT, Color.TRANSPARENT, r -> App.dark());
        EdgeToEdge.enable(a, bars, bars);
    }

    /** App vẽ tràn cả màn hình, nên phần trên phải chừa chỗ cho thanh trạng thái. */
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

    /** Nút trái tim: đỏ khi đã thích. */
    static void like(ImageView b, Song s, @Nullable Integer ink) {
        boolean on = Store.get().likes.contains(s.id);
        b.setImageResource(on ? R.drawable.ic_heart_full : R.drawable.ic_heart);
        tint(b, ink != null ? ink : color(b.getContext(), on ? R.color.like : R.color.muted));
        b.setContentDescription((on ? "Bỏ thích " : "Thích ") + s.title);
        b.setOnClickListener(v -> FavoriteDao.toggle(s));
    }

    /** Ảnh đại diện tròn. Chưa có ảnh thì hiện chữ cái đầu của tên. */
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
        if (min < 1) return "Vừa xong";
        if (min < 60) return min + " phút trước";
        if (min < 1440) return min / 60 + " giờ trước";
        if (min < 2880) return "Hôm qua";
        if (min < 1440 * 30) return min / 1440 + " ngày trước";
        return new SimpleDateFormat("d/M/yyyy", Locale.ROOT).format(new Date(at));
    }

    static String length(List<Song> songs) {
        double sum = 0;
        for (Song s : songs) sum += s.duration;
        long min = Math.round(sum / 60);
        return min < 1 ? "dưới 1 phút" : min < 60 ? min + " phút" : min / 60 + " giờ " + min % 60 + " phút";
    }

    /* ---------- Ô nhập ---------- */

    static String text(TextInputLayout box) {
        return box.getEditText().getText().toString();
    }

    /** Lỗi của ô nào hiện dưới ô đó. Lỗi chung thì hiện ở dòng riêng. */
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
