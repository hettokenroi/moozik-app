package vn.music143.model;

import java.util.ArrayList;
import java.util.List;

/** Album, playlist, nghệ sĩ, thể loại, bài đã thích... đều là một nhóm bài có trang riêng. */
public class SongGroup {
    public String to;
    public String kind;
    public String name;
    public String sub;
    public List<Song> songs = new ArrayList<>();
    /** Bài lấy bìa và màu nền cho trang. */
    public Song face;
    public boolean round;
    /** Bìa ghép từ bốn bài đầu. */
    public boolean mosaic;
    /** "heart" hoặc "up": bìa vẽ sẵn của hai danh sách cố định. */
    public String sign;
    /** Khoá để lưu album hoặc theo dõi nghệ sĩ. */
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
