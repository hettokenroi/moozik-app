package vn.music143.ui;

import android.view.LayoutInflater;
import android.view.ViewGroup;

import java.util.ArrayList;
import java.util.List;

import vn.music143.databinding.ItemCardBinding;
import vn.music143.databinding.ViewShelfBinding;
import vn.music143.model.Place;
import vn.music143.model.Song;
import vn.music143.model.SongGroup;
import vn.music143.player.Music;

/** A row of cards to swipe sideways, such as "Albums for you". Hides itself when empty. */
class Shelf {
    static class Card {
        String title;
        String sub;
        Song song;
        SongGroup group;
        Runnable open;
    }

    private final ViewShelfBinding view;
    private final Rows<Card, ItemCardBinding> rows = new Rows<>(c -> c.group != null ? c.group.to : c.song.id, ItemCardBinding::inflate, (v, c, i) -> {
        if (c.group != null) v.cover.show(c.group);
        else v.cover.show(c.song);
        v.title.setText(c.title);
        v.sub.setText(c.sub);
        v.getRoot().setOnClickListener(x -> c.open.run());
        v.getRoot().setOnLongClickListener(c.song == null ? null : x -> {
            Sheets.song(Ui.main(x.getContext()), c.song, null);
            return true;
        });
    });

    Shelf(ViewGroup parent) {
        this(ViewShelfBinding.inflate(LayoutInflater.from(parent.getContext()), parent, true));
    }

    Shelf(ViewShelfBinding view) {
        this.view = view;
        view.cards.setAdapter(rows);
    }

    private void show(String title, List<Card> cards) {
        view.title.setText(title);
        rows.submit(cards);
        Ui.show(view.getRoot(), !cards.isEmpty());
    }

    void groups(String title, List<SongGroup> groups) {
        List<Card> cards = new ArrayList<>();
        for (SongGroup g : groups) {
            Card c = new Card();
            c.group = g;
            c.title = g.name;
            c.sub = g.round ? g.kind : g.sub;
            c.open = () -> Ui.main(view.getRoot().getContext()).open(g.to);
            cards.add(c);
        }
        show(title, cards);
    }

    void songs(String title, List<Song> songs, SongAdapter.Sub sub, Place from) {
        List<Card> cards = new ArrayList<>();
        for (Song s : songs) {
            Card c = new Card();
            c.song = s;
            c.title = s.title;
            c.sub = sub.of(s);
            c.open = () -> Music.play(songs, s, from);
            cards.add(c);
        }
        show(title, cards);
    }
}
