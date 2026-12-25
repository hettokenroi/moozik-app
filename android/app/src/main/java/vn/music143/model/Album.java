package vn.music143.model;

public class Album {
    public final String id;
    public final String name;
    /** Bài lấy làm bìa. */
    public final String cover;
    public final long added;

    public Album(String id, String name, String cover, long added) {
        this.id = id;
        this.name = name;
        this.cover = cover;
        this.added = added;
    }
}
