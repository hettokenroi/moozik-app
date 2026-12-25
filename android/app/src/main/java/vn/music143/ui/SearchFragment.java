package vn.music143.ui;

import android.content.res.ColorStateList;
import android.text.Editable;
import android.text.TextWatcher;
import android.view.LayoutInflater;
import android.view.View;
import android.view.ViewGroup;

import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;

import vn.music143.data.Catalog;
import vn.music143.data.Groups;
import vn.music143.data.Store;
import vn.music143.data.Text;
import vn.music143.databinding.FragmentSearchBinding;
import vn.music143.databinding.ItemGenreBinding;
import vn.music143.model.Place;
import vn.music143.model.Song;
import vn.music143.model.SongGroup;

/** Tìm bài, nghệ sĩ, album, playlist. Chưa gõ gì thì hiện các ô thể loại. */
public class SearchFragment extends Page<FragmentSearchBinding> {
    private final Rows<SongGroup, ItemGenreBinding> genres = new Rows<>(g -> g.to, ItemGenreBinding::inflate, (v, g, i) -> {
        int[] c = g.face.colors;
        v.tile.setClipToOutline(true);
        v.tile.setBackgroundTintList(ColorStateList.valueOf(c[0]));
        v.name.setText(g.name);
        v.name.setTextColor(Text.on(c[0]));
        v.disc.show(g.face);
        v.tile.setOnClickListener(x -> main().open(g.to));
    });
    private final SongAdapter songs = new SongAdapter(false, null);
    private Shelf artists;
    private Shelf albums;
    private Shelf lists;

    @Override
    protected FragmentSearchBinding inflate(LayoutInflater i, ViewGroup p) {
        return FragmentSearchBinding.inflate(i, p, false);
    }

    @Override
    protected void setup() {
        Ui.padTop(ui.getRoot());
        ui.genres.setAdapter(genres);
        ui.songs.setAdapter(songs);
        artists = new Shelf(ui.shelves);
        albums = new Shelf(ui.shelves);
        lists = new Shelf(ui.shelves);
        ui.clear.setOnClickListener(v -> ui.query.setText(""));
        ui.query.setOnEditorActionListener((v, id, e) -> {
            WindowCompat.getInsetsController(requireActivity().getWindow(), ui.query).hide(WindowInsetsCompat.Type.ime());
            return true;
        });
        ui.query.addTextChangedListener(new TextWatcher() {
            @Override
            public void beforeTextChanged(CharSequence s, int a, int b, int c) {}

            @Override
            public void onTextChanged(CharSequence s, int a, int b, int c) {}

            @Override
            public void afterTextChanged(Editable e) {
                if (ui == null) return;
                render();
                ui.scroll.scrollTo(0, 0);
            }
        });
    }

    /** Khớp khi có đủ mọi chữ đã gõ, không cần dấu và không cần đúng thứ tự. */
    private static boolean hit(List<String> words, String text) {
        String t = Text.fold(text);
        for (String w : words) if (!t.contains(w)) return false;
        return true;
    }

    private static List<SongGroup> find(List<String> words, List<String> paths) {
        List<SongGroup> list = new ArrayList<>();
        for (SongGroup g : Groups.of(paths)) if (hit(words, g.name)) list.add(g);
        return list;
    }

    @Override
    protected void render() {
        String text = ui.query.getText().toString().trim();
        boolean on = !text.isEmpty();
        ui.clear.setVisibility(ui.query.length() > 0 ? View.VISIBLE : View.INVISIBLE);
        Ui.show(ui.genresTitle, !on);
        Ui.show(ui.genres, !on);
        Ui.show(ui.results, on);
        genres.submit(Groups.of(Groups.genres()));
        if (!on) {
            Ui.show(ui.none, false);
            return;
        }
        List<String> words = Arrays.asList(Text.fold(text).split("\\s+"));
        List<Song> found = new ArrayList<>();
        for (Song s : Store.get().allSongs()) if (hit(words, s.title + " " + s.artist + " " + Catalog.genreName(s.genre))) found.add(s);
        // Bài có tên khớp đứng trước bài chỉ khớp nghệ sĩ hoặc thể loại.
        Collections.sort(found, (a, b) -> Boolean.compare(hit(words, b.title), hit(words, a.title)));
        songs.from = new Place("Tìm kiếm", "\"" + text + "\"", "/tim");
        songs.submit(found);
        Ui.show(ui.songsTitle, !found.isEmpty());

        List<SongGroup> a = find(words, Groups.artists(true));
        List<SongGroup> b = find(words, Groups.albums());
        List<String> paths = Groups.genres();
        paths.add("/yeu-thich");
        paths.add("/nhac-cua-toi");
        paths.addAll(Groups.playlists());
        List<SongGroup> c = find(words, paths);
        artists.groups("Nghệ sĩ", a);
        albums.groups("Album", b);
        lists.groups("Playlist và thể loại", c);
        Ui.show(ui.none, found.isEmpty() && a.isEmpty() && b.isEmpty() && c.isEmpty());
        ui.none.setText("Không có gì khớp với \"" + text + "\". Thử gõ ít chữ hơn, không cần dấu.");
    }
}
