package vn.music143.model;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/** Bài đang nghe dở, để mở lại đúng chỗ trên bất kỳ máy nào. */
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

    /** Lần trước đã nghe tới cuối bài thì nghe lại từ đầu, không thì bấm phát sẽ hết bài ngay. */
    public double resumeAt(Song song) {
        return song.id.equals(id) && at < song.duration - 3 ? at : 0;
    }
}
