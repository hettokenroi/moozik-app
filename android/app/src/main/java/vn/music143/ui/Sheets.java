package vn.music143.ui;

import android.app.Activity;
import android.view.View;
import android.widget.LinearLayout;

import androidx.annotation.DrawableRes;
import androidx.annotation.Nullable;
import androidx.lifecycle.LifecycleOwner;
import androidx.lifecycle.Observer;
import androidx.recyclerview.widget.LinearLayoutManager;
import androidx.recyclerview.widget.RecyclerView;

import com.google.android.material.bottomsheet.BottomSheetBehavior;
import com.google.android.material.bottomsheet.BottomSheetDialog;

import java.util.ArrayList;
import java.util.List;

import vn.music143.App;
import vn.music143.R;
import vn.music143.dao.FavoriteDao;
import vn.music143.dao.Fail;
import vn.music143.dao.PlaylistDao;
import vn.music143.dao.SongDao;
import vn.music143.data.Catalog;
import vn.music143.data.Groups;
import vn.music143.data.Store;
import vn.music143.data.Text;
import vn.music143.databinding.ItemMenuBinding;
import vn.music143.databinding.ItemQueueBinding;
import vn.music143.databinding.SheetBinding;
import vn.music143.model.Playlist;
import vn.music143.model.Song;
import vn.music143.player.Music;

/** Các bảng kéo lên từ cạnh dưới: tuỳ chọn cho bài hát, chọn playlist, hàng chờ. */
final class Sheets {
    private final BottomSheetDialog dialog;
    private final SheetBinding ui;

    private Sheets(Activity a, String title, @Nullable String sub) {
        dialog = new BottomSheetDialog(a);
        ui = SheetBinding.inflate(a.getLayoutInflater());
        ui.title.setText(title);
        ui.sub.setText(sub);
        Ui.show(ui.sub, sub != null);
        Ui.show(ui.cover, false);
        dialog.setContentView(ui.getRoot());
        dialog.getBehavior().setState(BottomSheetBehavior.STATE_EXPANDED);
        dialog.getBehavior().setSkipCollapsed(true);
    }

    private ItemMenuBinding row(@DrawableRes int icon, String title, @Nullable String sub, Runnable run) {
        ItemMenuBinding v = ItemMenuBinding.inflate(dialog.getLayoutInflater(), ui.list, true);
        v.icon.setImageResource(icon);
        v.title.setText(title);
        v.sub.setText(sub);
        Ui.show(v.sub, sub != null);
        Ui.show(v.end, false);
        v.getRoot().setOnClickListener(x -> run.run());
        return v;
    }

    private Runnable then(Runnable run) {
        return () -> {
            dialog.dismiss();
            run.run();
        };
    }

    /* ---------- Tuỳ chọn cho một bài ---------- */

    static void song(MainActivity a, Song s, @Nullable String playlist) {
        Sheets m = new Sheets(a, s.title, s.artist);
        Ui.show(m.ui.cover, true);
        m.ui.cover.show(s);
        boolean liked = Store.get().likes.contains(s.id);
        m.row(R.drawable.ic_playlist_add, "Thêm vào playlist", null, m.then(() -> addToPlaylist(a, s)));
        m.row(liked ? R.drawable.ic_heart_full : R.drawable.ic_heart, liked ? "Bỏ thích" : "Thích bài này", null, m.then(() -> FavoriteDao.toggle(s)));
        if (Music.song() != null && !Music.song().id.equals(s.id)) m.row(R.drawable.ic_play_next, "Phát tiếp theo", null, m.then(() -> Music.playNext(s)));
        m.row(R.drawable.ic_mic, "Mở trang nghệ sĩ", null, m.then(() -> a.open("/nghe-si/" + Text.slug(s.artist))));
        if (s.album != null) m.row(R.drawable.ic_album, "Mở album", null, m.then(() -> a.open("/album/" + s.album)));
        if (playlist != null) m.row(R.drawable.ic_close, "Bỏ khỏi playlist này", null, m.then(() -> {
            PlaylistDao.remove(playlist, s.id);
            App.say("Đã bỏ \"" + s.title + "\" khỏi playlist.");
        }));
        if (s.mine) {
            m.row(R.drawable.ic_edit, "Sửa thông tin", null, m.then(() -> editSong(a, s)));
            m.row(R.drawable.ic_delete, "Xoá khỏi app", null, m.then(() -> Dialogs.confirm(a, "Xoá bài hát?",
                    "\"" + s.title + "\" sẽ bị xoá khỏi app và mọi playlist. File gốc trên máy bạn vẫn còn.", "Xoá bài hát", () -> {
                        Music.drop(s);
                        SongDao.delete(s);
                    })));
        }
        m.dialog.show();
    }

    private static void editSong(Activity a, Song s) {
        List<String> ids = new ArrayList<>(Catalog.GENRES.keySet());
        List<String> names = new ArrayList<>(Catalog.GENRES.values());
        Dialogs.form(a, "Sửa thông tin bài hát", null, "Lưu")
                .field(Fail.Field.FORM, "Tên bài", s.title, Dialogs.TEXT)
                .field(Fail.Field.OLD, "Nghệ sĩ", s.artist, Dialogs.TEXT)
                .choice(names, Catalog.genreName(s.genre))
                .show((form, done) -> {
                    if (form.get(0).trim().isEmpty()) {
                        done.done(new Fail(Fail.Field.FORM, "Bài hát cần có tên."));
                        return;
                    }
                    SongDao.edit(s, form.get(0), form.get(1), ids.get(Math.max(0, names.indexOf(form.chosen()))));
                    done.done(null);
                });
    }

    /* ---------- Playlist ---------- */

    interface Named {
        void name(String name);
    }

    static void askName(Activity a, String title, String action, String old, Named done) {
        Dialogs.form(a, title, null, action).field(Fail.Field.NAME, "Tên playlist", old, Dialogs.TEXT).show((form, end) -> {
            String name = form.get(0).trim();
            if (!name.isEmpty()) done.name(name);
            end.done(name.isEmpty() ? new Fail(Fail.Field.NAME, "Nhập tên playlist trước đã.") : null);
        });
    }

    static void createPlaylist(MainActivity a) {
        askName(a, "Tạo playlist", "Tạo", "", name -> a.open("/playlist/" + PlaylistDao.create(name)));
    }

    static void renamePlaylist(Activity a, String id, String old) {
        askName(a, "Đổi tên playlist", "Lưu", old, name -> PlaylistDao.rename(id, name));
    }

    static void deletePlaylist(Activity a, String id, String name, Runnable before) {
        Dialogs.confirm(a, "Xoá playlist?", "\"" + name + "\" sẽ bị xoá. Các bài hát trong đó vẫn còn trong app.", "Xoá playlist", () -> {
            before.run();
            PlaylistDao.delete(id);
            App.say("Đã xoá \"" + name + "\".");
        });
    }

    static void addToPlaylist(Activity a, Song s) {
        Sheets m = new Sheets(a, "Thêm vào playlist", s.title);
        m.row(R.drawable.ic_add, "Tạo playlist mới", null, m.then(() -> askName(a, "Tạo playlist", "Tạo", "", name -> {
            PlaylistDao.create(name, s.id);
            App.say("Đã tạo \"" + name + "\" với bài này.");
        })));
        for (Playlist p : Store.get().playlists) {
            boolean has = p.songs.contains(s.id);
            ItemMenuBinding v = m.row(R.drawable.ic_playlist, p.name, has ? "Đã có bài này, bấm để bỏ ra" : Groups.count(p.songs.size()), m.then(() -> {
                if (has) PlaylistDao.remove(p.id, s.id);
                else PlaylistDao.add(p.id, s.id);
                App.say(has ? "Đã bỏ khỏi \"" + p.name + "\"." : "Đã thêm vào \"" + p.name + "\".");
            }));
            Ui.show(v.end, has);
            v.end.setImageResource(R.drawable.ic_check);
            Ui.tint(v.end, Ui.color(a, R.color.accent));
        }
        m.dialog.show();
    }

    /* ---------- Hàng chờ ---------- */

    static void queue(MainActivity a) {
        Sheets m = new Sheets(a, "Tiếp theo", "");
        Rows<Song, ItemQueueBinding> rows = new Rows<>(s -> s.id, ItemQueueBinding::inflate, (v, s, i) -> {
            v.cover.show(s);
            v.title.setText(s.title);
            v.sub.setText(s.artist);
            v.remove.setContentDescription("Bỏ " + s.title + " khỏi hàng chờ");
            v.remove.setOnClickListener(x -> Music.drop(s));
            v.getRoot().setOnClickListener(x -> Music.jump(i));
        });
        RecyclerView list = new RecyclerView(m.dialog.getContext());
        list.setLayoutManager(new LinearLayoutManager(a));
        list.setNestedScrollingEnabled(false);
        list.setAdapter(rows);
        m.ui.list.addView(list, new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT));
        Observer<Integer> fill = n -> {
            List<Song> next = Music.upNext();
            rows.submit(next);
            m.ui.sub.setVisibility(View.VISIBLE);
            m.ui.sub.setText(next.isEmpty() ? "Hết danh sách sau bài này." : Groups.count(next.size()));
        };
        Music.live().observe((LifecycleOwner) a, fill);
        m.dialog.setOnDismissListener(d -> Music.live().removeObserver(fill));
        m.dialog.show();
    }
}
