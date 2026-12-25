package vn.music143.model;

import com.google.firebase.firestore.DocumentSnapshot;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import vn.music143.data.Text;

public class Song {
    public String id;
    public String title;
    public String artist;
    public String genre = "other";
    public String album;
    /** The background, line and accent colours of the cover. */
    public int[] colors;
    /** In seconds. */
    public double duration;
    /** Built-in songs have their files in the assets folder. */
    public String asset;
    /** The score: each note has a start, a length and a pitch. Used to draw the cover. */
    public double[][] notes;
    /** Files without a score are drawn from how loud the sound is. */
    public float[] peaks = {};
    public long size;
    public long at;
    /** The person's own music. */
    public boolean mine;
    /** A song in the shared library, added by a manager. */
    public boolean shared;
    /** The file is on Firebase Storage. */
    public boolean cloud;

    public static Song from(DocumentSnapshot d, boolean mine) {
        Song s = new Song();
        s.id = d.getId();
        s.title = d.getString("title");
        s.artist = d.getString("artist");
        s.genre = d.getString("genre");
        List<?> hex = (List<?>) d.get("colors");
        s.colors = new int[]{Text.color(hex.get(0)), Text.color(hex.get(1)), Text.color(hex.get(2))};
        s.duration = d.getDouble("duration");
        List<?> peaks = (List<?>) d.get("peaks");
        s.peaks = new float[peaks.size()];
        for (int i = 0; i < s.peaks.length; i++) s.peaks[i] = ((Number) peaks.get(i)).floatValue();
        Long size = d.getLong("size");
        Long at = d.getLong("at");
        s.size = size == null ? 0 : size;
        s.at = at == null ? 0 : at;
        s.cloud = Boolean.TRUE.equals(d.getBoolean("cloud"));
        s.mine = mine;
        s.shared = !mine;
        return s;
    }

    public Map<String, Object> toMap() {
        List<String> hex = new ArrayList<>();
        for (int c : colors) hex.add(Text.hex(c));
        List<Double> p = new ArrayList<>();
        for (float v : peaks) p.add((double) v);
        Map<String, Object> m = new HashMap<>();
        m.put("title", title);
        m.put("artist", artist);
        m.put("genre", genre);
        m.put("colors", hex);
        m.put("duration", duration);
        m.put("peaks", p);
        m.put("size", size);
        m.put("at", at);
        m.put("cloud", cloud);
        return m;
    }
}
