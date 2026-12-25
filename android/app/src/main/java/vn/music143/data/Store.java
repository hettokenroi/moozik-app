package vn.music143.data;

import android.os.Handler;
import android.os.Looper;
import android.util.Log;

import androidx.annotation.Nullable;
import androidx.lifecycle.LiveData;
import androidx.lifecycle.MutableLiveData;

import com.google.firebase.auth.FirebaseAuth;
import com.google.firebase.auth.FirebaseUser;
import com.google.firebase.firestore.CollectionReference;
import com.google.firebase.firestore.DocumentReference;
import com.google.firebase.firestore.DocumentSnapshot;
import com.google.firebase.firestore.FieldValue;
import com.google.firebase.firestore.FirebaseFirestore;
import com.google.firebase.firestore.ListenerRegistration;
import com.google.firebase.firestore.MetadataChanges;
import com.google.firebase.firestore.Query;
import com.google.firebase.firestore.WriteBatch;

import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

import vn.music143.App;
import vn.music143.dao.SongDao;
import vn.music143.dao.UserDao;
import vn.music143.model.Album;
import vn.music143.model.Last;
import vn.music143.model.Notice;
import vn.music143.model.Playlist;
import vn.music143.model.Song;

/**
 * Dữ liệu đang có trên máy. Đọc từ Firestore theo thời gian thực, nên đổi ở máy này thì máy kia thấy ngay.
 * Việc ghi nằm trong các lớp DAO. Các danh sách luôn được thay mới chứ không sửa tại chỗ, để luồng phát nhạc đọc cùng lúc vẫn an toàn.
 */
public final class Store {
    public enum Phase { LOADING, OUT, IN }

    private static final Store STORE = new Store();
    private static final String TAG = "Store";

    public static Store get() {
        return STORE;
    }

    private Store() {}

    private final MutableLiveData<Store> live = new MutableLiveData<>(this);
    private final Handler main = new Handler(Looper.getMainLooper());
    private final List<ListenerRegistration> listeners = new ArrayList<>();
    private final Set<String> arrived = new HashSet<>();
    private final Runnable late = this::late;
    private String uid;

    public Phase phase = Phase.LOADING;
    public String name = "Bạn";
    @Nullable public String photo;
    /** Mới nhất đứng đầu. */
    public volatile List<String> likes;
    /** "album:..." đã lưu và "artist:..." đang theo dõi. */
    public List<String> saved;
    public List<String> recent;
    public List<String> places;
    public Map<String, Long> plays;
    public List<Playlist> playlists;
    public volatile List<Song> mine;
    public volatile List<Song> shared;
    /** Bài tự thêm có file nằm trên máy này. */
    public volatile Set<String> here;
    public Map<String, Long> allPlays = new HashMap<>();
    public Map<String, Long> allLikes = new HashMap<>();
    public boolean shuffle;
    /** "off", "all" hoặc "one". */
    public String repeat;
    public long seen;
    @Nullable public Last last;
    private List<Notice> notices;

    {
        clear();
    }

    private void clear() {
        name = "Bạn";
        photo = null;
        likes = saved = recent = places = Collections.emptyList();
        plays = Collections.emptyMap();
        playlists = Collections.emptyList();
        mine = shared = Collections.emptyList();
        here = Collections.emptySet();
        notices = Collections.emptyList();
        shuffle = false;
        repeat = "off";
        seen = Long.MAX_VALUE;
        last = null;
        arrived.clear();
    }

    /** Mất mạng ngay lần đầu trên máy này: vẫn cho vào app để nghe nhạc có sẵn. */
    private void late() {
        if (phase == Phase.LOADING) phase = Phase.IN;
        arrived.add("late");
        changed();
    }

    public LiveData<Store> live() {
        return live;
    }

    public void changed() {
        live.setValue(this);
    }

    /** Đã biết hết các bài, nên có thể mở lại bài nghe dở. */
    public boolean ready() {
        return phase == Phase.IN && (arrived.contains("late") || (arrived.contains("user") && arrived.contains("mine") && arrived.contains("shared")));
    }

    /* ---------- Địa chỉ trong Firestore ---------- */

    @Nullable
    public static FirebaseUser user() {
        return FirebaseAuth.getInstance().getCurrentUser();
    }

    public static FirebaseFirestore db() {
        return FirebaseFirestore.getInstance();
    }

    public static DocumentReference userDoc() {
        return db().collection("users").document(user().getUid());
    }

    public static CollectionReference under(String name) {
        return userDoc().collection(name);
    }

    /* ---------- Đọc dữ liệu ---------- */

    public void start() {
        FirebaseAuth.getInstance().addAuthStateListener(a -> {
            FirebaseUser u = a.getCurrentUser();
            String id = u == null ? null : u.getUid();
            if (id != null && id.equals(uid)) return;
            close();
            uid = id;
            clear();
            phase = u == null ? Phase.OUT : Phase.LOADING;
            changed();
            if (u != null) open();
        });
    }

    public void close() {
        for (ListenerRegistration l : listeners) l.remove();
        listeners.clear();
        main.removeCallbacks(late);
        uid = null;
    }

    private boolean lost(Exception e) {
        if (e == null) return false;
        Log.e(TAG, "Không đọc được dữ liệu", e);
        if (user() != null) App.say("Không đọc được dữ liệu từ Firebase. Kiểm tra mạng rồi mở lại app.");
        return true;
    }

    private void open() {
        String me = uid;
        boolean[] creating = {false};
        main.postDelayed(late, 6000);
        here = SongDao.filesHere();

        listeners.add(userDoc().addSnapshotListener((d, e) -> {
            if (lost(e)) return;
            if (!d.exists()) {
                if (d.getMetadata().isFromCache() || creating[0]) return;
                creating[0] = true;
                UserDao.createProfile();
                return;
            }
            read(d);
            phase = Phase.IN;
            boolean first = arrived.add("user");
            changed();
            if (first) remember(d);
        }));
        listeners.add(under("playlists").orderBy("at", Query.Direction.DESCENDING).addSnapshotListener((s, e) -> {
            if (lost(e)) return;
            List<Playlist> list = new ArrayList<>();
            for (DocumentSnapshot d : s.getDocuments()) list.add(Playlist.from(d));
            playlists = list;
            changed();
        }));
        listeners.add(under("songs").orderBy("at").addSnapshotListener(MetadataChanges.INCLUDE, (s, e) -> {
            if (lost(e)) return;
            mine = songs(s.getDocuments(), true);
            arrived.add("mine");
            changed();
            // Storage chỉ nhận file khi Firestore đã ghi nhận bài, nên đợi máy chủ xác nhận rồi mới tải lên.
            if (!s.getMetadata().hasPendingWrites()) SongDao.uploadRest();
        }));
        listeners.add(db().collection("songs").orderBy("at", Query.Direction.DESCENDING).addSnapshotListener((s, e) -> {
            if (lost(e)) return;
            shared = songs(s.getDocuments(), false);
            arrived.add("shared");
            changed();
        }));
        listeners.add(under("notices").orderBy("at", Query.Direction.DESCENDING).limit(40).addSnapshotListener((s, e) -> {
            if (lost(e)) return;
            List<Notice> list = new ArrayList<>();
            for (DocumentSnapshot d : s.getDocuments()) list.add(notice(d));
            notices = list;
            changed();
        }));
        db().collection("stats").get().addOnSuccessListener(s -> {
            if (!me.equals(uid)) return;
            Map<String, Long> p = new HashMap<>();
            Map<String, Long> l = new HashMap<>();
            for (DocumentSnapshot d : s.getDocuments()) {
                if (d.getLong("plays") != null) p.put(d.getId(), d.getLong("plays"));
                if (d.getLong("likes") != null) l.put(d.getId(), d.getLong("likes"));
            }
            allPlays = p;
            allLikes = l;
            changed();
        });
    }

    private static List<Song> songs(List<DocumentSnapshot> docs, boolean mine) {
        List<Song> list = new ArrayList<>();
        for (DocumentSnapshot d : docs) list.add(Song.from(d, mine));
        return list;
    }

    @SuppressWarnings("unchecked")
    private static List<String> strings(DocumentSnapshot d, String key, boolean newestFirst) {
        List<String> list = d.get(key) instanceof List ? new ArrayList<>((List<String>) d.get(key)) : new ArrayList<>();
        if (newestFirst) Collections.reverse(list);
        return list;
    }

    @SuppressWarnings("unchecked")
    private void read(DocumentSnapshot d) {
        name = d.getString("name");
        photo = d.getString("photo");
        likes = strings(d, "likes", true);
        saved = strings(d, "saved", true);
        recent = strings(d, "recent", false);
        places = strings(d, "places", false);
        plays = d.get("plays") instanceof Map ? (Map<String, Long>) d.get("plays") : Collections.emptyMap();
        shuffle = Boolean.TRUE.equals(d.getBoolean("shuffle"));
        repeat = d.getString("repeat");
        Long at = d.getLong("seen");
        seen = at == null ? 0 : at;
        last = Last.from(d.get("last"));
    }

    /** Lần đầu đăng nhập trên máy này thì báo cho chủ tài khoản biết. */
    private void remember(DocumentSnapshot d) {
        String device = UserDao.device();
        // Chỉ so phần tên máy, để đổi tên app không bị tính là máy mới.
        String phone = device.substring(device.indexOf(" trên "));
        for (String known : strings(d, "devices", false)) if (known.endsWith(phone)) return;
        WriteBatch batch = db().batch();
        batch.update(userDoc(), "devices", FieldValue.arrayUnion(device));
        batch.set(under("notices").document(), UserDao.notice("login", device));
        batch.commit().addOnFailureListener(this::lost);
    }

    /* ---------- Tra cứu bài hát ---------- */

    public List<Song> allSongs() {
        List<Song> all = new ArrayList<>(Catalog.songs);
        all.addAll(shared);
        all.addAll(mine);
        return all;
    }

    @Nullable
    public Song find(String id) {
        for (Song s : Catalog.songs) if (s.id.equals(id)) return s;
        for (Song s : shared) if (s.id.equals(id)) return s;
        for (Song s : mine) if (s.id.equals(id)) return s;
        return null;
    }

    public List<Song> pick(List<String> ids) {
        List<Song> list = new ArrayList<>();
        for (String id : ids) {
            Song s = find(id);
            if (s != null) list.add(s);
        }
        return list;
    }

    /** Bài tự thêm mà chưa tải lên Firebase thì chỉ máy có file mới phát được. */
    public boolean canPlay(Song s) {
        return s.asset != null || s.cloud || here.contains(s.id);
    }

    public long plays(Song s) {
        Long n = allPlays.get(s.id);
        return n == null ? 0 : Math.max(0, n);
    }

    public long likes(Song s) {
        Long n = allLikes.get(s.id);
        return n == null ? 0 : Math.max(0, n);
    }

    /* ---------- Thông báo ---------- */

    private static Notice notice(DocumentSnapshot d) {
        String kind = d.getString("kind");
        String detail = d.getString("detail");
        Long t = d.getLong("at");
        long at = t == null ? 0 : t;
        switch (kind == null ? "" : kind) {
            case "welcome":
                return new Notice(kind, at, "/tim", "Tài khoản của bạn đã sẵn sàng", "Bấm trái tim để lưu bài, hoặc tạo playlist đầu tiên.");
            case "login":
                return new Notice(kind, at, "/ca-nhan", "Đăng nhập trên máy mới: " + detail, "Nếu không phải bạn, hãy đổi mật khẩu ngay.");
            case "password":
                return new Notice(kind, at, "/ca-nhan", "Mật khẩu vừa được đổi", "Các máy khác sẽ phải đăng nhập lại.");
            default:
                return new Notice("linked", at, "/ca-nhan", "Đã nối với " + ("facebook".equals(detail) ? "Facebook" : "Google"), "Từ giờ bạn đăng nhập được bằng tài khoản này.");
        }
    }

    public List<Notice> feed() {
        List<Notice> all = new ArrayList<>(notices);
        for (Album a : Catalog.ALBUMS) {
            int n = 0;
            for (Song s : Catalog.songs) if (a.id.equals(s.album)) n++;
            Notice x = new Notice("album", a.added, "/album/" + a.id, "Album mới: " + a.name, n + " bài");
            x.song = find(a.cover);
            all.add(x);
        }
        for (Song s : shared.subList(0, Math.min(20, shared.size()))) {
            Notice x = new Notice("album", s.at, "/the-loai/" + s.genre, "Bài mới: " + s.title, s.artist);
            x.song = s;
            all.add(x);
        }
        Collections.sort(all, (a, b) -> Long.compare(b.at, a.at));
        return all;
    }

    public int unread() {
        int n = 0;
        for (Notice x : feed()) if (x.at > seen) n++;
        return n;
    }
}
