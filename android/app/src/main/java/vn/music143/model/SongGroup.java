package vn.music143.model;

import java.util.ArrayList;
import java.util.List;

/** Albums, playlists, artists, genres, liked songs... are all a group of songs with its own page. */
public class SongGroup {
    public String to;
    public String kind;
    public String name;
    public String sub;
    public List<Song> songs = new ArrayList<>();
    /** The song whose cover and colours the page uses. */
    public Song face;
    public boolean round;
    /** A cover made from the first four songs. */
    public boolean mosaic;
    /** "heart" or "up": the ready-made covers of the two fixed lists. */
    public String sign;
    /** The key for saving an album or following an artist. */
    public String key;

    public SongGroup(String to, String kind, String name) {
        this.to = to;
        this.kind = kind;
        this.name = name;
    }

    public Place place() {
        return new Place(kind, name, to);
    }
}
