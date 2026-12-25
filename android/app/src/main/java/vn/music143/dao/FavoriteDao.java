package vn.music143.dao;

import com.google.firebase.firestore.FieldValue;
import com.google.firebase.firestore.SetOptions;
import com.google.firebase.firestore.WriteBatch;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import vn.music143.data.Store;
import vn.music143.model.Song;

/** Liked songs, saved albums and followed artists. */
public final class FavoriteDao {
    private FavoriteDao() {}

    public static void toggle(Song song) {
        Store s = Store.get();
        boolean on = !s.likes.contains(song.id);
        WriteBatch batch = Store.db().batch();
        batch.update(Store.userDoc(), "likes", on ? FieldValue.arrayUnion(song.id) : FieldValue.arrayRemove(song.id));
        // Everyone's total likes. Private music doesn't count.
        if (!song.mine) batch.set(Store.db().collection("stats").document(song.id), UserDao.map("likes", FieldValue.increment(on ? 1 : -1)), SetOptions.merge());
        batch.commit().addOnFailureListener(UserDao::refused);

        // Change the screen right away, so two quick taps still count correctly.
        List<String> likes = new ArrayList<>(s.likes);
        if (on) likes.add(0, song.id);
        else likes.remove(song.id);
        s.likes = likes;
        s.allLikes = add(s.allLikes, song.id, on ? 1 : -1);
        s.changed();
    }

    static Map<String, Long> add(Map<String, Long> all, String id, long by) {
        Map<String, Long> m = new HashMap<>(all);
        Long old = m.get(id);
        m.put(id, Math.max(0, (old == null ? 0 : old) + by));
        return m;
    }

    /** The key is "album:pocket-classics" or "artist:erik-satie". */
    public static void toggleSaved(String key) {
        boolean on = !Store.get().saved.contains(key);
        UserDao.save(UserDao.map("saved", on ? FieldValue.arrayUnion(key) : FieldValue.arrayRemove(key)));
    }
}
