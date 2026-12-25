package vn.music143.data;

import androidx.annotation.Nullable;

import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

import vn.music143.model.Album;
import vn.music143.model.Playlist;
import vn.music143.model.Song;
import vn.music143.model.SongGroup;

/** Dựng các nhóm bài từ địa chỉ như "/album/dem-noel". Bản web dùng cùng cách đặt địa chỉ, nên hai bên hiểu nhau. */
public final class Groups {
    private Groups() {}

    public static final int[] LIKES = {0xffffd21f, 0xff16171d};
    public static final int[] MINE = {0xff2f6f8f, 0xffffffff};

    public static String count(int n) {
        return n + " bài";
    }

    @Nullable
    public static SongGroup of(String to) {
        Store s = Store.get();
        String[] part = to.split("/");
        String type = part.length > 1 ? part[1] : "";
        String id = part.length > 2 ? part[2] : "";
        switch (type) {
            case "album": {
                Album a = Catalog.album(id);
                if (a == null) return null;
                SongGroup g = new SongGroup(to, "Album", a.name);
                Set<String> artists = new LinkedHashSet<>();
                for (Song x : Catalog.songs) {
                    if (!id.equals(x.album)) continue;
                    g.songs.add(x);
                    artists.add(x.artist);
                }
                g.sub = artists.size() == 1 ? g.songs.get(0).artist : "Nhiều nghệ sĩ";
                g.face = s.find(a.cover);
                g.key = "album:" + id;
                return g;
            }
            case "playlist": {
                for (Playlist p : s.playlists) {
                    if (!p.id.equals(id)) continue;
                    SongGroup g = new SongGroup(to, "Playlist", p.name);
                    g.songs = s.pick(p.songs);
                    g.sub = g.songs.isEmpty() ? "Chưa có bài nào" : count(g.songs.size());
                    g.face = g.songs.isEmpty() ? null : g.songs.get(0);
                    g.mosaic = true;
                    return g;
                }
                return null;
            }
            case "nghe-si": {
                List<Song> songs = new ArrayList<>();
                for (Song x : s.allSongs()) if (Text.slug(x.artist).equals(id)) songs.add(x);
                if (songs.isEmpty()) return null;
                Song face = songs.get(0);
                SongGroup g = new SongGroup(to, "Nghệ sĩ", face.artist);
                // Bài nhiều người nghe đứng trước.
                Collections.sort(songs, (a, b) -> Long.compare(s.plays(b), s.plays(a)));
                g.songs = songs;
                String about = Catalog.about(face.artist);
                g.sub = about.isEmpty() ? count(songs.size()) : about;
                g.face = face;
                g.round = true;
                g.key = "artist:" + id;
                return g;
            }
            case "the-loai": {
                SongGroup g = new SongGroup(to, "Thể loại", Catalog.genreName(id));
                for (Song x : s.allSongs()) if (id.equals(x.genre)) g.songs.add(x);
                if (g.songs.isEmpty()) return null;
                g.sub = count(g.songs.size());
                g.face = g.songs.get(Math.min(1, g.songs.size() - 1));
                g.mosaic = true;
                return g;
            }
            case "yeu-thich": {
                SongGroup g = new SongGroup(to, "Playlist", "Bài đã thích");
                g.songs = s.pick(s.likes);
                g.sub = count(g.songs.size());
                g.sign = "heart";
                return g;
            }
            case "nhac-cua-toi": {
                SongGroup g = new SongGroup(to, "Playlist", "Nhạc của tôi");
                g.songs = new ArrayList<>(s.mine);
                g.sub = s.mine.isEmpty() ? "Thêm nhạc từ máy" : count(s.mine.size());
                g.sign = "up";
                return g;
            }
            default:
                return null;
        }
    }

    public static List<SongGroup> of(Iterable<String> paths) {
        List<SongGroup> list = new ArrayList<>();
        for (String p : paths) {
            SongGroup g = of(p);
            if (g != null) list.add(g);
        }
        return list;
    }

    public static List<String> albums() {
        List<String> list = new ArrayList<>();
        for (Album a : Catalog.ALBUMS) list.add("/album/" + a.id);
        return list;
    }

    public static List<String> artists(boolean withMine) {
        Set<String> set = new LinkedHashSet<>();
        for (Song x : Catalog.songs) set.add("/nghe-si/" + Text.slug(x.artist));
        for (Song x : Store.get().shared) set.add("/nghe-si/" + Text.slug(x.artist));
        if (withMine) for (Song x : Store.get().mine) set.add("/nghe-si/" + Text.slug(x.artist));
        return new ArrayList<>(set);
    }

    public static List<String> genres() {
        List<String> list = new ArrayList<>();
        for (String g : Catalog.GENRES.keySet()) list.add("/the-loai/" + g);
        return list;
    }

    public static List<String> playlists() {
        List<String> list = new ArrayList<>();
        for (Playlist p : Store.get().playlists) list.add("/playlist/" + p.id);
        return list;
    }

    /** Album đã lưu và nghệ sĩ đang theo dõi. */
    public static List<String> saved() {
        List<String> list = new ArrayList<>();
        for (String k : Store.get().saved) list.add(k.replaceFirst("^album:", "/album/").replaceFirst("^artist:", "/nghe-si/"));
        return list;
    }
}
