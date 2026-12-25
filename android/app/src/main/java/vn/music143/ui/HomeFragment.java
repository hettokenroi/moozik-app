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
import java.util.regex.Pattern;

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

/** Trang chủ: tấm lớn vuốt ngang, bảng xếp hạng bài được thích, album và các gợi ý. */
public class HomeFragment extends Page<FragmentHomeBinding> {
    private static final Pattern SURNAME = Pattern.compile("(?iu)Nguyễn|Trần|Lê|Phạm|Hoàng|Huỳnh|Phan|Vũ|Võ|Đặng|Bùi|Đỗ|Hồ|Ngô|Dương|Lý|Đinh|Trương|Đoàn");
    private static final List<String> STARTERS = Arrays.asList("jingle-bells", "xa-lo-nua-dem", "canon", "mua-dau-hem", "cup-dien");

    /** Một tấm lớn đầu trang. */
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
    private final SongAdapter loved = new SongAdapter(true, s -> Store.get().likes(s) > 0 ? Store.get().likes(s) + " lượt thích, " + s.artist : s.artist);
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
        ui.bell.setOnClickListener(v -> main().open("/thong-bao"));
        // Chữ to hơn thì tấm lớn cao thêm, để không mất nút phát.
        ui.banner.getLayoutParams().height = Math.round(Ui.dp(requireContext(), 212) * Math.max(1, getResources().getConfiguration().fontScale));
        ui.banner.setAdapter(banner);
        ui.banner.registerOnPageChangeCallback(new ViewPager2.OnPageChangeCallback() {
            @Override
            public void onPageSelected(int position) {
                if (ui != null) dots();
            }
        });
        ui.loved.setAdapter(loved);
        loved.from = home("Được yêu thích");
        albums = new Shelf(ui.shelves);
        mostPlayed = new Shelf(ui.shelves);
        recent = new Shelf(ui.shelves);
        artists = new Shelf(ui.shelves);
        genres = new Shelf(ui.shelves);
    }

    private static Place home(String name) {
        return new Place("Trang chủ", name, "/#" + name);
    }

    @Override
    protected void render() {
        Store s = Store.get();
        ui.greeting.setText(greeting() + ", " + callName(s.name));
        int unread = s.unread();
        Ui.show(ui.badge, unread > 0);
        ui.bell.setContentDescription(unread > 0 ? "Thông báo, " + unread + " mục mới" : "Thông báo");

        banner.submit(slides(s));
        dots();

        List<Song> pool = new ArrayList<>(Catalog.songs);
        pool.addAll(s.shared);
        List<Song> top = new ArrayList<>();
        for (Song x : pool) if (s.likes(x) > 0) top.add(x);
        Collections.sort(top, (a, b) -> s.likes(a) != s.likes(b) ? Long.compare(s.likes(b), s.likes(a)) : Long.compare(s.plays(b), s.plays(a)));
        ui.lovedTitle.setText(top.size() >= 3 ? "Được yêu thích nhất" : "Nghe thử");
        for (Song x : s.pick(STARTERS)) if (!top.contains(x)) top.add(x);
        loved.submit(new ArrayList<>(top.subList(0, Math.min(5, top.size()))));

        albums.groups("Album cho bạn", Groups.of(Groups.albums()));
        List<Song> most = new ArrayList<>();
        for (Song x : s.allSongs()) if (mine(s, x) > 1) most.add(x);
        Collections.sort(most, (a, b) -> Long.compare(mine(s, b), mine(s, a)));
        mostPlayed.songs("Bạn nghe nhiều nhất", most.size() > 2 ? most.subList(0, Math.min(10, most.size())) : Collections.emptyList(), x -> mine(s, x) + " lượt nghe", home("Nghe nhiều nhất"));
        List<Song> last = s.pick(s.recent);
        recent.songs("Mới nghe gần đây", last.size() > 2 ? last.subList(0, Math.min(10, last.size())) : Collections.emptyList(), x -> x.artist, home("Mới nghe gần đây"));
        artists.groups("Nghệ sĩ", Groups.of(Groups.artists(false)));
        genres.groups("Nghe theo thể loại", Groups.of(Groups.genres()));
    }

    private static long mine(Store s, Song x) {
        Long n = s.plays.get(x.id);
        return n == null ? 0 : n;
    }

    /** Tấm đầu là bài đang nghe dở, sau đó là các album mới. */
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
            x.lead = from == null || from.to.startsWith("/#") ? "Bài đang nghe" : "Từ " + from.kind.toLowerCase(Locale.ROOT) + " " + from.name;
            x.title = song.title;
            x.sub = song.artist;
            x.label = Music.playing() ? "Tạm dừng" : at > 1 ? "Nghe tiếp từ " + Text.clock(at) : "Nghe bài này";
            x.play = () -> {
                if (Music.song() != null) Music.toggle();
                else Music.play(s.allSongs(), song, home("Tất cả bài hát"));
            };
            x.open = song.album == null ? () -> main().open("/nghe-si/" + Text.slug(song.artist)) : () -> main().open("/album/" + song.album);
            list.add(x);
        }
        for (SongGroup g : Groups.of(Groups.albums())) {
            Slide x = new Slide();
            x.key = g.to;
            x.song = g.face;
            x.lead = "Album";
            x.title = g.name;
            x.sub = Groups.count(g.songs.size()) + ", " + g.sub;
            x.label = Music.isFrom(g.to) && Music.playing() ? "Tạm dừng" : "Nghe album";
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

    private static String greeting() {
        int h = Calendar.getInstance().get(Calendar.HOUR_OF_DAY);
        return h < 4 ? "Khuya rồi" : h < 11 ? "Chào buổi sáng" : h < 14 ? "Chào buổi trưa" : h < 18 ? "Chào buổi chiều" : "Chào buổi tối";
    }

    /** "Nguyễn Văn An" và "An Nguyễn" đều gọi là "An". */
    private static String callName(String name) {
        String[] words = name.trim().split("\\s+");
        String end = words[words.length - 1];
        return SURNAME.matcher(end).matches() ? words[0] : end;
    }
}
