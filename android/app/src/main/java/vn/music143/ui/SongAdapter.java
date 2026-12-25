package vn.music143.ui;

import android.content.Context;

import androidx.annotation.Nullable;

import java.util.List;

import vn.music143.R;
import vn.music143.data.Store;
import vn.music143.databinding.ItemSongBinding;
import vn.music143.model.Place;
import vn.music143.model.Song;
import vn.music143.player.Music;

/** Danh sách bài hát, dùng ở trang chủ, tìm kiếm và trang chi tiết. */
class SongAdapter extends Rows<Song, ItemSongBinding> {
    interface Sub {
        String of(Song s);
    }

    /** Danh sách này là playlist nào, để có thêm mục "Bỏ khỏi playlist này". */
    @Nullable String playlist;
    /** Nơi phát, để trang trình phát ghi "Đang phát từ...". */
    Place from;

    private final boolean ranked;
    private final Sub sub;

    SongAdapter(boolean ranked, @Nullable Sub sub) {
        super(s -> s.id, ItemSongBinding::inflate, null);
        this.ranked = ranked;
        this.sub = sub;
    }

    static String state(Song s) {
        if (!s.mine || s.cloud) return s.artist;
        return (Store.get().here.contains(s.id) ? "Chỉ có trên máy này, " : "Chỉ có trên máy đã thêm, ") + s.artist;
    }

    @Override
    protected void fill(ItemSongBinding v, Song s, int i) {
        Context c = v.getRoot().getContext();
        Song now = Music.song();
        boolean on = now != null && now.id.equals(s.id);
        Ui.show(v.number, ranked);
        v.number.setText(String.valueOf(i + 1));
        v.number.setTextColor(Ui.color(c, on ? R.color.accent : R.color.muted));
        v.cover.show(s);
        v.title.setText(s.title);
        v.title.setTextColor(Ui.color(c, on ? R.color.accent : R.color.text));
        v.sub.setText(sub == null ? state(s) : sub.of(s));
        v.getRoot().setAlpha(Store.get().canPlay(s) ? 1 : 0.55f);
        v.getRoot().setSelected(on);
        Ui.like(v.like, s, null);
        Ui.tint(v.more, Ui.color(c, R.color.muted));
        v.more.setContentDescription("Tuỳ chọn cho " + s.title);
        v.more.setOnClickListener(x -> Sheets.song(Ui.main(c), s, playlist));
        List<Song> all = items();
        v.getRoot().setOnClickListener(x -> Music.play(all, s, from));
        v.getRoot().setOnLongClickListener(x -> {
            Sheets.song(Ui.main(c), s, playlist);
            return true;
        });
    }
}
