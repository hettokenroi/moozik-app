package vn.music143.model;

import java.util.HashMap;
import java.util.Map;

/** Where a song is being played from, for example an album. */
public class Place {
    public final String kind;
    public final String name;
    public final String to;

    public Place(String kind, String name, String to) {
        this.kind = kind;
        this.name = name;
        this.to = to;
    }

    public static Place from(Object o) {
        if (!(o instanceof Map)) return null;
        Map<?, ?> m = (Map<?, ?>) o;
        return new Place(String.valueOf(m.get("kind")), String.valueOf(m.get("name")), String.valueOf(m.get("to")));
    }

    public Map<String, Object> toMap() {
        Map<String, Object> m = new HashMap<>();
        m.put("kind", kind);
        m.put("name", name);
        m.put("to", to);
        return m;
    }
}
