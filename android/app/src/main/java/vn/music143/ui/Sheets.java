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

/** The sheets that slide up from the bottom: song options, picking a playlist, the queue. */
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

    /* ---------- Song options ---------- */

    static void song(MainActivity a, Song s, @Nullable String playlist) {
        Sheets m = new Sheets(a, s.title, s.artist);
        Ui.show(m.ui.cover, true);
        m.ui.cover.show(s);
        boolean liked = Store.get().likes.contains(s.id);
        m.row(R.drawable.ic_playlist_add, "Add to playlist", null, m.then(() -> addToPlaylist(a, s)));
        m.row(liked ? R.drawable.ic_heart_full : R.drawable.ic_heart, liked ? "Unlike" : "Like this song", null, m.then(() -> FavoriteDao.toggle(s)));
        if (Music.song() != null && !Music.song().id.equals(s.id)) m.row(R.drawable.ic_play_next, "Play next", null, m.then(() -> Music.playNext(s)));
        m.row(R.drawable.ic_mic, "Go to artist", null, m.then(() -> a.open("/artist/" + Text.slug(s.artist))));
        if (s.album != null) m.row(R.drawable.ic_album, "Go to album", null, m.then(() -> a.open("/album/" + s.album)));
        if (playlist != null) m.row(R.drawable.ic_close, "Remove from this playlist", null, m.then(() -> {
            PlaylistDao.remove(playlist, s.id);
            App.say("Removed \"" + s.title + "\" from the playlist.");
        }));
        if (s.mine) {
            m.row(R.drawable.ic_edit, "Edit details", null, m.then(() -> editSong(a, s)));
            m.row(R.drawable.ic_delete, "Delete from the app", null, m.then(() -> Dialogs.confirm(a, "Delete song?",
                    "\"" + s.title + "\" will be deleted from the app and every playlist. The original file on your phone stays.", "Delete song", () -> {
                        Music.drop(s);
                        SongDao.delete(s);
                    })));
        }
        m.dialog.show();
    }

    private static void editSong(Activity a, Song s) {
        List<String> ids = new ArrayList<>(Catalog.GENRES.keySet());
        List<String> names = new ArrayList<>(Catalog.GENRES.values());
        Dialogs.form(a, "Edit song details", null, "Save")
                .field(Fail.Field.FORM, "Title", s.title, Dialogs.TEXT)
                .field(Fail.Field.OLD, "Artist", s.artist, Dialogs.TEXT)
                .choice(names, Catalog.genreName(s.genre))
                .show((form, done) -> {
                    if (form.get(0).trim().isEmpty()) {
                        done.done(new Fail(Fail.Field.FORM, "The song needs a title."));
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
        Dialogs.form(a, title, null, action).field(Fail.Field.NAME, "Playlist name", old, Dialogs.TEXT).show((form, end) -> {
            String name = form.get(0).trim();
            if (!name.isEmpty()) done.name(name);
            end.done(name.isEmpty() ? new Fail(Fail.Field.NAME, "Enter a playlist name first.") : null);
        });
    }

    static void createPlaylist(MainActivity a) {
        askName(a, "New playlist", "Create", "", name -> a.open("/playlist/" + PlaylistDao.create(name)));
    }

    static void renamePlaylist(Activity a, String id, String old) {
        askName(a, "Rename playlist", "Save", old, name -> PlaylistDao.rename(id, name));
    }

    static void deletePlaylist(Activity a, String id, String name, Runnable before) {
        Dialogs.confirm(a, "Delete playlist?", "\"" + name + "\" will be deleted. Its songs will stay in the app.", "Delete playlist", () -> {
            before.run();
            PlaylistDao.delete(id);
            App.say("Deleted \"" + name + "\".");
        });
    }

    static void addToPlaylist(Activity a, Song s) {
        Sheets m = new Sheets(a, "Add to playlist", s.title);
        m.row(R.drawable.ic_add, "New playlist", null, m.then(() -> askName(a, "New playlist", "Create", "", name -> {
            PlaylistDao.create(name, s.id);
            App.say("Created \"" + name + "\" with this song.");
        })));
        for (Playlist p : Store.get().playlists) {
            boolean has = p.songs.contains(s.id);
            ItemMenuBinding v = m.row(R.drawable.ic_playlist, p.name, has ? "Already has this song, tap to remove it" : Groups.count(p.songs.size()), m.then(() -> {
                if (has) PlaylistDao.remove(p.id, s.id);
                else PlaylistDao.add(p.id, s.id);
                App.say(has ? "Removed from \"" + p.name + "\"." : "Added to \"" + p.name + "\".");
            }));
            Ui.show(v.end, has);
            v.end.setImageResource(R.drawable.ic_check);
            Ui.tint(v.end, Ui.color(a, R.color.accent));
        }
        m.dialog.show();
    }

    /* ---------- Queue ---------- */

    static void queue(MainActivity a) {
        Sheets m = new Sheets(a, "Up next", "");
        Rows<Song, ItemQueueBinding> rows = new Rows<>(s -> s.id, ItemQueueBinding::inflate, (v, s, i) -> {
            v.cover.show(s);
            v.title.setText(s.title);
            v.sub.setText(s.artist);
            v.remove.setContentDescription("Remove " + s.title + " from the queue");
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
            m.ui.sub.setText(next.isEmpty() ? "The list ends after this song." : Groups.count(next.size()));
        };
        Music.live().observe((LifecycleOwner) a, fill);
        m.dialog.setOnDismissListener(d -> Music.live().removeObserver(fill));
        m.dialog.show();
    }
}
