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

/** Finds songs, artists, albums and playlists. Shows the genre tiles while nothing is typed. */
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

    /** Matches when every typed word is found, whatever the accents or the order. */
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
        // Songs whose title matches come before those matching only by artist or genre.
        Collections.sort(found, (a, b) -> Boolean.compare(hit(words, b.title), hit(words, a.title)));
        songs.from = new Place("Search", "\"" + text + "\"", "/search");
        songs.submit(found);
        Ui.show(ui.songsTitle, !found.isEmpty());

        List<SongGroup> a = find(words, Groups.artists(true));
        List<SongGroup> b = find(words, Groups.albums());
        List<String> paths = Groups.genres();
        paths.add("/liked");
        paths.add("/my-music");
        paths.addAll(Groups.playlists());
        List<SongGroup> c = find(words, paths);
        artists.groups("Artists", a);
        albums.groups("Albums", b);
        lists.groups("Playlists and genres", c);
        Ui.show(ui.none, found.isEmpty() && a.isEmpty() && b.isEmpty() && c.isEmpty());
        ui.none.setText("Nothing matches \"" + text + "\". Try fewer letters. Accents don't matter.");
    }
}
