package vn.music143.ui;

import android.content.res.ColorStateList;
import android.net.Uri;
import android.os.Bundle;
import android.text.TextUtils;
import android.view.LayoutInflater;
import android.view.View;
import android.view.ViewGroup;
import android.widget.ImageButton;

import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.annotation.NonNull;
import androidx.core.view.ViewCompat;
import androidx.recyclerview.widget.ConcatAdapter;
import androidx.recyclerview.widget.LinearLayoutManager;
import androidx.recyclerview.widget.RecyclerView;

import java.util.Collections;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

import vn.music143.App;
import vn.music143.R;
import vn.music143.dao.FavoriteDao;
import vn.music143.dao.SongDao;
import vn.music143.data.Groups;
import vn.music143.data.Store;
import vn.music143.data.Text;
import vn.music143.databinding.FragmentListBinding;
import vn.music143.databinding.ItemListHeaderBinding;
import vn.music143.databinding.ViewShelfBinding;
import vn.music143.model.Playlist;
import vn.music143.model.Song;
import vn.music143.model.SongGroup;
import vn.music143.player.Music;

/** The page of an album, a playlist, an artist, a genre, Liked songs or My music. */
public class SongListFragment extends Page<FragmentListBinding> {
    private static final String TO = "to";

    private final ActivityResultLauncher<String[]> pick = registerForActivityResult(new ActivityResultContracts.OpenMultipleDocuments(), this::add);
    private final Rows<SongGroup, ItemListHeaderBinding> head = new Rows<>(g -> g.to, ItemListHeaderBinding::inflate, (v, g, i) -> header(v, g));
    private SongAdapter songs;
    private final Rows<List<SongGroup>, ViewShelfBinding> more = new Rows<>(List::size, ViewShelfBinding::inflate, (v, list, i) -> new Shelf(v).groups("Albums", list));
    private SongGroup group;
    private int top;

    static SongListFragment of(String to) {
        SongListFragment f = new SongListFragment();
        Bundle b = new Bundle();
        b.putString(TO, to);
        f.setArguments(b);
        return f;
    }

    String to() {
        return requireArguments().getString(TO);
    }

    private String part(int i) {
        String[] p = to().split("/");
        return p.length > i ? p[i] : "";
    }

    private boolean is(String type) {
        return part(1).equals(type);
    }

    @Override
    int ground() {
        if (group != null && group.sign != null) return group.sign.equals("heart") ? Groups.LIKES[0] : Groups.MINE[0];
        return group == null || group.face == null ? Ui.color(requireContext(), R.color.raised) : group.face.colors[0];
    }

    @Override
    protected FragmentListBinding inflate(LayoutInflater i, ViewGroup p) {
        return FragmentListBinding.inflate(i, p, false);
    }

    @Override
    protected void setup() {
        songs = new SongAdapter(false, is("my-music") ? null : s -> {
            long n = Store.get().plays(s);
            return n > 0 && !s.mine ? SongAdapter.state(s) + ", " + Text.many(n, "play") : SongAdapter.state(s);
        });
        ui.songs.setAdapter(new ConcatAdapter(head, songs, more));
        ui.back.setOnClickListener(v -> requireActivity().getOnBackPressedDispatcher().onBackPressed());
        ViewCompat.setOnApplyWindowInsetsListener(ui.bar, (v, all) -> {
            top = Ui.bars(all).top;
            v.setPadding(v.getPaddingLeft(), top + Ui.dp(v.getContext(), 4), v.getPaddingRight(), v.getPaddingBottom());
            if (head.getItemCount() > 0) head.notifyItemChanged(0, "fill");
            return all;
        });
        Ui.askInsets(ui.bar);
        ui.songs.addOnScrollListener(new RecyclerView.OnScrollListener() {
            @Override
            public void onScrolled(@NonNull RecyclerView r, int dx, int dy) {
                if (ui != null) bar();
            }
        });
    }

    /** Once the title has scrolled away, it shows in the top bar. */
    private void bar() {
        LinearLayoutManager m = (LinearLayoutManager) ui.songs.getLayoutManager();
        View first = m.findViewByPosition(0);
        boolean gone = first == null ? songs.getItemCount() > 0 && m.findFirstVisibleItemPosition() > 0 : -first.getTop() > Ui.dp(requireContext(), 230);
        ui.barTitle.setAlpha(gone ? 1 : 0);
        ui.bar.setBackgroundColor(gone ? ground() : 0);
    }

    @Override
    protected void render() {
        group = Groups.of(to());
        if (group == null) {
            // Wait while loading. If it still isn't there afterwards, it has been deleted.
            group = new SongGroup(to(), "", Store.get().ready() ? "Page not found" : "Loading…");
            group.sub = Store.get().ready() ? "What you're looking for may have been deleted." : "";
            group.mosaic = true;
        }
        int ink = Text.on(ground());
        Ui.tint(ui.back, ink);
        ui.barTitle.setText(group.name);
        ui.barTitle.setTextColor(ink);
        head.submit(Collections.singletonList(group));
        songs.from = group.place();
        songs.playlist = is("playlist") ? part(2) : null;
        songs.submit(group.songs);
        if (is("artist")) {
            Set<String> albums = new LinkedHashSet<>();
            for (Song s : group.songs) if (s.album != null) albums.add("/album/" + s.album);
            List<SongGroup> list = Groups.of(albums);
            more.submit(list.isEmpty() ? Collections.emptyList() : Collections.singletonList(list));
        }
        bar();
        if (isResumed()) main().tintBars();
    }

    private void header(ItemListHeaderBinding v, SongGroup g) {
        int ground = ground();
        int ink = Text.on(ground);
        boolean known = !g.kind.isEmpty();
        v.ground.setBackgroundColor(ground);
        v.ground.setPadding(v.ground.getPaddingLeft(), top + Ui.dp(v.getRoot().getContext(), 44), v.ground.getPaddingRight(), v.ground.getPaddingBottom());
        v.cover.show(g);
        v.kind.setText(g.kind);
        v.name.setText(g.name);
        v.facts.setText(facts(g));
        v.kind.setTextColor(ink);
        v.name.setTextColor(ink);
        v.facts.setTextColor(ink);

        boolean playing = Music.playing() && Music.isFrom(g.to);
        Ui.show(v.play, !g.songs.isEmpty());
        v.play.setImageResource(playing ? R.drawable.ic_pause : R.drawable.ic_play);
        v.play.setContentDescription((playing ? "Pause " : "Play ") + g.name);
        v.play.setOnClickListener(x -> Music.play(g.songs, null, g.place()));
        Ui.show(v.shuffle, g.songs.size() > 1);
        mode(v.shuffle, Music.shuffle(), Ui.color(requireContext(), R.color.text));
        v.shuffle.setOnClickListener(x -> Music.toggleShuffle());

        boolean saved = g.key != null && Store.get().saved.contains(g.key);
        Ui.show(v.save, g.key != null);
        v.save.setText(g.round ? (saved ? "Following" : "Follow") : saved ? "Saved" : "Save album");
        v.save.setOnClickListener(x -> FavoriteDao.toggleSaved(g.key));

        boolean playlist = is("playlist") && known;
        Ui.show(v.edit, playlist);
        Ui.show(v.delete, playlist);
        v.edit.setOnClickListener(x -> Sheets.renamePlaylist(requireActivity(), part(2), g.name));
        v.delete.setOnClickListener(x -> Sheets.deletePlaylist(requireActivity(), part(2), g.name, () -> getParentFragmentManager().popBackStack()));
        Ui.show(v.add, is("my-music"));
        v.add.setOnClickListener(x -> pick.launch(new String[]{"audio/*"}));

        int away = known ? away(g) : 0;
        String empty = !known ? "" : !g.songs.isEmpty() ? (away > 0 ? Groups.count(away) + " in this list " + (away == 1 ? "is" : "are") + " no longer in the app." : "")
                : is("liked") ? "Tap the heart next to a song to save it here."
                : is("playlist") ? "Open the three-dot menu next to a song and choose \"Add to playlist\"."
                : "Choose MP3, M4A or WAV files from this phone, up to 25 MB each. Name a file \"Artist - Title\" and the app fills in the details for you.";
        v.empty.setText(empty);
        Ui.show(v.empty, !empty.isEmpty());
    }

    /** The shuffle and repeat buttons: fully lit, with a background, when switched on. */
    static void mode(ImageButton b, boolean on, int ink) {
        Ui.tint(b, on ? ink : Text.alpha(ink, 0.6));
        b.setBackgroundResource(on ? R.drawable.bg_brand_circle : R.drawable.bg_none);
        b.setBackgroundTintList(ColorStateList.valueOf(Text.alpha(ink, 0.16)));
        b.setSelected(on);
    }

    private int away(SongGroup g) {
        if (is("liked")) return Store.get().likes.size() - g.songs.size();
        for (Playlist p : Store.get().playlists) if (is("playlist") && p.id.equals(part(2))) return p.songs.size() - g.songs.size();
        return 0;
    }

    private String facts(SongGroup g) {
        if (g.kind.isEmpty()) return g.sub;
        String size = g.songs.isEmpty() ? "No songs yet" : Groups.count(g.songs.size()) + ", " + Ui.length(g.songs);
        if (is("my-music")) return size + ", room for " + Math.max(0, SongDao.MAX_SONGS - g.songs.size()) + " more";
        if (is("album")) return g.sub + ", " + size;
        if (is("artist") && g.sub.endsWith(".")) return g.sub + " " + size;
        return size;
    }

    private void add(List<Uri> files) {
        if (files.isEmpty() || Store.user() == null) return;
        App.say(files.size() > 1 ? "Adding " + files.size() + " songs…" : "Adding the song…");
        SongDao.importFiles(files, (added, failed) -> {
            String text = added > 0 ? "Added " + Text.many(added, "song") + ". " : "";
            if (!failed.isEmpty()) text += "Couldn't add: " + TextUtils.join(", ", failed) + ".";
            App.say(text.trim());
        });
    }
}
