package vn.music143.dao;

import com.google.firebase.firestore.DocumentReference;
import com.google.firebase.firestore.FieldValue;

import java.util.Arrays;

import vn.music143.data.Store;

/** Creates, edits and deletes the person's playlists. */
public final class PlaylistDao {
    private PlaylistDao() {}

    private static DocumentReference doc(String id) {
        return Store.under("playlists").document(id);
    }

    /** Returns the id of the new playlist. */
    public static String create(String name, String... songs) {
        DocumentReference d = Store.under("playlists").document();
        d.set(UserDao.map("name", name.trim(), "songs", Arrays.asList(songs), "at", System.currentTimeMillis())).addOnFailureListener(UserDao::refused);
        return d.getId();
    }

    public static void rename(String id, String name) {
        doc(id).update("name", name.trim()).addOnFailureListener(UserDao::refused);
    }

    public static void add(String id, String song) {
        doc(id).update("songs", FieldValue.arrayUnion(song)).addOnFailureListener(UserDao::refused);
    }

    public static void remove(String id, String song) {
        doc(id).update("songs", FieldValue.arrayRemove(song)).addOnFailureListener(UserDao::refused);
    }

    public static void delete(String id) {
        doc(id).delete().addOnFailureListener(UserDao::refused);
    }
}
