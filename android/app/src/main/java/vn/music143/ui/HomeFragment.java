package vn.music143.ui;

import android.content.res.ColorStateList;
import android.view.LayoutInflater;
import android.view.View;
import android.view.ViewGroup;
import android.widget.LinearLayout;

import androidx.viewpager2.widget.ViewPager2;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.Calendar;
import java.util.Collections;
import java.util.List;
import java.util.Locale;

import vn.music143.R;
import vn.music143.data.Catalog;
import vn.music143.data.Groups;
import vn.music143.data.Store;
import vn.music143.data.Text;
import vn.music143.databinding.FragmentHomeBinding;
import vn.music143.databinding.ItemBannerBinding;
import vn.music143.model.Last;
import vn.music143.model.Place;
import vn.music143.model.Song;
import vn.music143.model.SongGroup;
import vn.music143.player.Music;

/** Home: big panels to swipe through, the most liked songs, albums and suggestions. */
public class HomeFragment extends Page<FragmentHomeBinding> {
    private static final List<String> STARTERS = Arrays.asList("jingle-bells", "midnight-highway", "canon", "rain-in-the-alley", "blackout");

    /** One big panel at the top. */
    private static class Slide {
        String key;
        Song song;
        String lead;
        String title;
        String sub;
        String label;
        Runnable play;
        Runnable open;
    }

    private final Rows<Slide, ItemBannerBinding> banner = new Rows<>(s -> s.key, ItemBannerBinding::inflate, (v, s, i) -> {
        int ink = Text.on(s.song.colors[0]);
        v.tile.setClipToOutline(true);
        v.tile.setBackgroundTintList(ColorStateList.valueOf(s.song.colors[0]));
        v.disc.show(s.song);
        v.lead.setText(s.lead);
        v.title.setText(s.title);
        v.sub.setText(s.sub);
        v.lead.setTextColor(ink);
        v.title.setTextColor(ink);
        v.sub.setTextColor(ink);
        v.play.setText(s.label);
        v.play.setBackgroundTintList(ColorStateList.valueOf(ink));
        v.play.setTextColor(Text.on(ink));
        v.play.setOnClickListener(x -> s.play.run());
        v.tile.setOnClickListener(x -> s.open.run());
    });
    private final SongAdapter loved = new SongAdapter(true, s -> Store.get().likes(s) > 0 ? Text.many(Store.get().likes(s), "like") + ", " + s.artist : s.artist);
    private Shelf albums;
    private Shelf mostPlayed;
    private Shelf recent;
    private Shelf artists;
    private Shelf genres;

    @Override
    protected FragmentHomeBinding inflate(LayoutInflater i, ViewGroup p) {
        return FragmentHomeBinding.inflate(i, p, false);
    }

    @Override
    protected void setup() {
        Ui.padTop(ui.getRoot());
        ui.bell.setOnClickListener(v -> main().open("/notifications"));
        // Larger text makes the panel taller, so the play button is never cut off.
        ui.banner.getLayoutParams().height = Math.round(Ui.dp(requireContext(), 212) * Math.max(1, getResources().getConfiguration().fontScale));
        ui.banner.setAdapter(banner);
        ui.banner.registerOnPageChangeCallback(new ViewPager2.OnPageChangeCallback() {
            @Override
            public void onPageSelected(int position) {
                if (ui != null) dots();
            }
        });
        ui.loved.setAdapter(loved);
        loved.from = home("Most liked");
        albums = new Shelf(ui.shelves);
        mostPlayed = new Shelf(ui.shelves);
        recent = new Shelf(ui.shelves);
        artists = new Shelf(ui.shelves);
        genres = new Shelf(ui.shelves);
    }

    private static Place home(String name) {
        return new Place("Home", name, "/#" + name);
    }

    @Override
    protected void render() {
        Store s = Store.get();
        ui.greeting.setText(greeting() + ", " + together(s.name));
        int unread = s.unread();
        Ui.show(ui.badge, unread > 0);
        ui.bell.setContentDescription(unread > 0 ? "Notifications, " + unread + " new" : "Notifications");

        banner.submit(slides(s));
        dots();

        List<Song> pool = new ArrayList<>(Catalog.songs);
        pool.addAll(s.shared);
        List<Song> top = new ArrayList<>();
        for (Song x : pool) if (s.likes(x) > 0) top.add(x);
        Collections.sort(top, (a, b) -> s.likes(a) != s.likes(b) ? Long.compare(s.likes(b), s.likes(a)) : Long.compare(s.plays(b), s.plays(a)));
        ui.lovedTitle.setText(top.size() >= 3 ? "Most liked" : "Try these");
        for (Song x : s.pick(STARTERS)) if (!top.contains(x)) top.add(x);
        loved.submit(new ArrayList<>(top.subList(0, Math.min(5, top.size()))));

        albums.groups("Albums for you", Groups.of(Groups.albums()));
        List<Song> most = new ArrayList<>();
        for (Song x : s.allSongs()) if (mine(s, x) > 1) most.add(x);
        Collections.sort(most, (a, b) -> Long.compare(mine(s, b), mine(s, a)));
        mostPlayed.songs("Your most played", most.size() > 2 ? most.subList(0, Math.min(10, most.size())) : Collections.emptyList(), x -> Text.many(mine(s, x), "play"), home("Most played"));
        List<Song> last = s.pick(s.recent);
        recent.songs("Recently played", last.size() > 2 ? last.subList(0, Math.min(10, last.size())) : Collections.emptyList(), x -> x.artist, home("Recently played"));
        artists.groups("Artists", Groups.of(Groups.artists(false)));
        genres.groups("Browse by genre", Groups.of(Groups.genres()));
    }

    private static long mine(Store s, Song x) {
        Long n = s.plays.get(x.id);
        return n == null ? 0 : n;
    }

    /** The first panel is the last song played, followed by the new albums. */
    private List<Slide> slides(Store s) {
        List<Slide> list = new ArrayList<>();
        Last last = s.last;
        Song song = Music.song() != null ? Music.song() : last == null ? null : s.find(last.id);
        if (song != null) {
            Slide x = new Slide();
            boolean live = Music.song() != null;
            double at = live ? Music.now() : last.resumeAt(song);
            Place from = live ? Music.from() : last.from;
            x.key = "now";
            x.song = song;
            x.lead = from == null || from.to.startsWith("/#") ? "Now playing" : "From " + from.kind.toLowerCase(Locale.ROOT) + " " + from.name;
            x.title = song.title;
            x.sub = song.artist;
            x.label = Music.playing() ? "Pause" : at > 1 ? "Resume from " + Text.clock(at) : "Play this song";
            x.play = () -> {
                if (Music.song() != null) Music.toggle();
                else Music.play(s.allSongs(), song, home("All songs"));
            };
            x.open = song.album == null ? () -> main().open("/artist/" + Text.slug(song.artist)) : () -> main().open("/album/" + song.album);
            list.add(x);
        }
        for (SongGroup g : Groups.of(Groups.albums())) {
            Slide x = new Slide();
            x.key = g.to;
            x.song = g.face;
            x.lead = "Album";
            x.title = g.name;
            x.sub = Groups.count(g.songs.size()) + ", " + g.sub;
            x.label = Music.isFrom(g.to) && Music.playing() ? "Pause" : "Play album";
            x.play = () -> Music.play(g.songs, null, g.place());
            x.open = () -> main().open(g.to);
            list.add(x);
        }
        return list;
    }

    private void dots() {
        int n = banner.getItemCount();
        while (ui.dots.getChildCount() > n) ui.dots.removeViewAt(0);
        while (ui.dots.getChildCount() < n) {
            View dot = new View(requireContext());
            dot.setBackgroundResource(R.drawable.dot);
            LinearLayout.LayoutParams size = new LinearLayout.LayoutParams(Ui.dp(requireContext(), 8), Ui.dp(requireContext(), 8));
            size.setMargins(Ui.dp(requireContext(), 4), 0, Ui.dp(requireContext(), 4), 0);
            ui.dots.addView(dot, size);
        }
        for (int i = 0; i < n; i++) ui.dots.getChildAt(i).setSelected(i == ui.banner.getCurrentItem());
    }

    /** Keeps a short name on one line. */
    private static String together(String name) {
        return name.length() > 20 ? name : name.replace(' ', '\u00a0');
    }

    private static String greeting() {
        int h = Calendar.getInstance().get(Calendar.HOUR_OF_DAY);
        return h < 4 ? "Up late" : h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
    }
}
