package vn.music143.model;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/** The last song played, to reopen it at the same spot on any device. */
public class Last {
    public String id;
    public double at;
    public List<String> list = new ArrayList<>();
    public Place from;

    public static Last from(Object o) {
        if (!(o instanceof Map)) return null;
        Map<?, ?> m = (Map<?, ?>) o;
        Last l = new Last();
        l.id = (String) m.get("id");
        l.at = m.get("at") instanceof Number ? ((Number) m.get("at")).doubleValue() : 0;
        if (m.get("list") instanceof List) for (Object x : (List<?>) m.get("list")) l.list.add((String) x);
        l.from = Place.from(m.get("from"));
        return l;
    }

    /** If the song was played to the end, start over, or pressing play would finish it at once. */
    public double resumeAt(Song song) {
        return song.id.equals(id) && at < song.duration - 3 ? at : 0;
    }
}
