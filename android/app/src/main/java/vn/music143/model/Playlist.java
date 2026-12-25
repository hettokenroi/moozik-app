package vn.music143.model;

import com.google.firebase.firestore.DocumentSnapshot;

import java.util.ArrayList;
import java.util.List;

public class Playlist {
    public String id;
    public String name;
    public List<String> songs = new ArrayList<>();
    public long at;

    @SuppressWarnings("unchecked")
    public static Playlist from(DocumentSnapshot d) {
        Playlist p = new Playlist();
        p.id = d.getId();
        p.name = d.getString("name");
        p.songs = (List<String>) d.get("songs");
        Long at = d.getLong("at");
        p.at = at == null ? 0 : at;
        return p;
    }
}
