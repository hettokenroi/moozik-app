package vn.music143.data;

import android.content.Context;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import vn.music143.model.Album;
import vn.music143.model.Song;

/** The songs built into the app, plus the lists of albums and genres. */
public final class Catalog {
    private Catalog() {}

    public static List<Song> songs = Collections.emptyList();

    public static final Map<String, String> GENRES = new LinkedHashMap<>();
    static {
        GENRES.put("classical", "Classical");
        GENRES.put("christmas", "Christmas");
        GENRES.put("lofi", "Lo-fi");
        GENRES.put("electronic", "Electronic");
        GENRES.put("rock", "Rock");
        GENRES.put("vpop", "V-pop");
        GENRES.put("usuk", "US-UK");
        GENRES.put("kpop", "K-pop");
        GENRES.put("other", "Other");
    }

    /** Newest first. */
    public static final List<Album> ALBUMS = Arrays.asList(
            new Album("christmas-eve", "Christmas Eve", "jingle-bells", 1797984000000L),
            new Album("high-voltage", "High Voltage", "midnight-highway", 1797897600000L),
            new Album("rainy-attic", "Rainy Day Attic", "rain-in-the-alley", 1797811200000L),
            new Album("pocket-classics", "Pocket Classics", "ode-to-joy", 1797724800000L));

    private static final Map<String, String> ABOUT = new HashMap<>();
    static {
        ABOUT.put("Ludwig van Beethoven", "German composer, 1770 to 1827.");
        ABOUT.put("Johann Pachelbel", "German Baroque composer, 1653 to 1706.");
        ABOUT.put("Erik Satie", "French composer, 1866 to 1925.");
        ABOUT.put("James Lord Pierpont", "American songwriter, 1822 to 1893.");
        ABOUT.put("Franz Xaver Gruber", "Austrian teacher and organist, 1787 to 1863.");
        ABOUT.put("Traditional Carol", "An old English carol, author unknown.");
        ABOUT.put("Moozik", "Music written for this app.");
    }

    private static final int[][] PALETTES = {
            {0xff1f4d3a, 0xfff3e6c4, 0xffffb000},
            {0xffc8372d, 0xffffe3b0, 0xff1b1b1f},
            {0xff14284b, 0xfff4ebd0, 0xfff7c948},
            {0xff18a999, 0xff06231f, 0xfffff06a},
            {0xfff06a3c, 0xff1a1310, 0xfffff1d0},
            {0xff6f8fa6, 0xff12202b, 0xffffe27a},
            {0xfff2b705, 0xff1d1d22, 0xffc8321f},
    };

    public static String genreName(String id) {
        String n = GENRES.get(id);
        return n == null ? "Other" : n;
    }

    public static String about(String artist) {
        String a = ABOUT.get(artist);
        return a == null ? "" : a;
    }

    public static Album album(String id) {
        for (Album a : ALBUMS) if (a.id.equals(id)) return a;
        return null;
    }

    public static int[] paletteFor(String text) {
        int h = 0;
        for (int i = 0; i < text.length(); i += Character.charCount(text.codePointAt(i))) h = h * 31 + text.codePointAt(i);
        return PALETTES[Integer.remainderUnsigned(h, PALETTES.length)].clone();
    }

    public static void load(Context c) {
        try (InputStream in = c.getAssets().open("catalog.json")) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buf = new byte[16384];
            for (int n; (n = in.read(buf)) > 0; ) out.write(buf, 0, n);
            JSONArray all = new JSONArray(out.toString("UTF-8"));
            List<Song> list = new ArrayList<>();
            for (int i = 0; i < all.length(); i++) list.add(read(all.getJSONObject(i)));
            songs = Collections.unmodifiableList(list);
        } catch (IOException | JSONException e) {
            throw new IllegalStateException("Couldn't read catalog.json", e);
        }
    }

    private static Song read(JSONObject o) throws JSONException {
        Song s = new Song();
        s.id = o.getString("id");
        s.title = o.getString("title");
        s.artist = o.getString("artist");
        s.genre = o.getString("genre");
        s.album = o.getString("album");
        s.duration = o.getDouble("duration");
        s.asset = o.getString("src");
        JSONArray c = o.getJSONArray("colors");
        s.colors = new int[]{Text.color(c.get(0)), Text.color(c.get(1)), Text.color(c.get(2))};
        JSONArray notes = o.getJSONArray("notes");
        s.notes = new double[notes.length()][];
        for (int i = 0; i < s.notes.length; i++) {
            JSONArray n = notes.getJSONArray(i);
            s.notes[i] = new double[]{n.getDouble(0), n.getDouble(1), n.getDouble(2)};
        }
        return s;
    }
}
