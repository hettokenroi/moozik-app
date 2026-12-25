package vn.music143.model;

/** One line on the Notifications page. */
public class Notice {
    public String kind;
    public String text;
    public String detail;
    public long at;
    /** The page to open when tapped. */
    public String to;
    public Song song;

    public Notice(String kind, long at, String to, String text, String detail) {
        this.kind = kind;
        this.at = at;
        this.to = to;
        this.text = text;
        this.detail = detail;
    }
}
