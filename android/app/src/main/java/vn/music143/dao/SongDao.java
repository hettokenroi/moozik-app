package vn.music143.dao;

import android.content.ContentResolver;
import android.content.Context;
import android.database.Cursor;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import android.provider.OpenableColumns;
import android.util.Log;

import com.google.android.gms.tasks.Tasks;
import com.google.firebase.firestore.DocumentReference;
import com.google.firebase.firestore.FieldPath;
import com.google.firebase.firestore.FieldValue;
import com.google.firebase.firestore.SetOptions;
import com.google.firebase.firestore.WriteBatch;
import com.google.firebase.storage.FirebaseStorage;
import com.google.firebase.storage.StorageMetadata;
import com.google.firebase.storage.StorageReference;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

import vn.music143.App;
import vn.music143.data.Catalog;
import vn.music143.data.Store;
import vn.music143.model.Place;
import vn.music143.model.Playlist;
import vn.music143.model.Song;

/** Songs: plays, the last position, and the music people add. */
public final class SongDao {
    private SongDao() {}

    public static final int MAX_SONGS = 100;
    private static final long MAX_BYTES = 25L * 1024 * 1024;
    private static final ExecutorService WORK = Executors.newSingleThreadExecutor();
    private static final Handler MAIN = new Handler(Looper.getMainLooper());
    private static final Set<String> uploading = new HashSet<>();

    /* ---------- Listening ---------- */

    public static void countPlay(Song song) {
        if (Store.user() == null) return;
        WriteBatch batch = Store.db().batch();
        batch.update(Store.userDoc(), FieldPath.of("plays", song.id), FieldValue.increment(1));
        if (!song.mine) batch.set(Store.db().collection("stats").document(song.id), UserDao.map("plays", FieldValue.increment(1)), SetOptions.merge());
        batch.commit().addOnFailureListener(e -> Log.e("SongDao", "Couldn't save the play", e));
        Store s = Store.get();
        s.allPlays = FavoriteDao.add(s.allPlays, song.id, 1);
        s.changed();
    }

    public static void saveLast(String id, long seconds, List<String> list, Place from) {
        UserDao.save(UserDao.map("last", UserDao.map("id", id, "at", seconds, "list", new ArrayList<>(list.subList(0, Math.min(500, list.size()))),
                "from", from == null ? null : from.toMap(), "when", System.currentTimeMillis())));
    }

    private static List<String> front(List<String> old, String x, int max) {
        List<String> list = new ArrayList<>(old);
        list.remove(x);
        list.add(0, x);
        return new ArrayList<>(list.subList(0, Math.min(max, list.size())));
    }

    public static void saveRecent(String id) {
        List<String> old = Store.get().recent;
        if (old.isEmpty() || !old.get(0).equals(id)) UserDao.save(UserDao.map("recent", front(old, id, 20)));
    }

    public static void savePlace(Place from) {
        if (from != null && !from.to.startsWith("/#") && !from.to.startsWith("/search")) UserDao.save(UserDao.map("places", front(Store.get().places, from.to, 12)));
    }

    /* ---------- Music files ---------- */

    private static File file(String id) {
        return new File(new File(App.context().getFilesDir(), "music"), id);
    }

    public static Set<String> filesHere() {
        String[] names = new File(App.context().getFilesDir(), "music").list();
        Set<String> set = new HashSet<>();
        if (names != null) Collections.addAll(set, names);
        return set;
    }

    private static StorageReference remote(Song s) {
        return FirebaseStorage.getInstance().getReference(s.shared ? "library/" + s.id : "music/" + Store.user().getUid() + "/" + s.id);
    }

    /** Finds the file to play. The player calls this on its own thread, so waiting for the network is fine. */
    public static Uri locate(String id) throws IOException {
        Song s = Store.get().find(id);
        if (s == null) throw new IOException("No song called " + id);
        if (s.asset != null) return Uri.parse("asset:///" + s.asset);
        if (file(id).exists()) return Uri.fromFile(file(id));
        if (!s.cloud || Store.user() == null) throw new IOException("The file is not on this device");
        try {
            return Tasks.await(remote(s).getDownloadUrl());
        } catch (ExecutionException | InterruptedException e) {
            throw new IOException("Couldn't get the file from Firebase", e);
        }
    }

    static void deleteFiles(Song s) {
        File f = file(s.id);
        if (f.exists() && !f.delete()) Log.w("SongDao", "Couldn't delete " + f);
        if (s.cloud) remote(s).delete().addOnFailureListener(e -> Log.w("SongDao", "Couldn't delete the file on Firebase", e));
    }

    /* ---------- The person's own music ---------- */

    public interface Imported {
        void done(int added, List<String> failed);
    }

    public static void importFiles(List<Uri> files, Imported done) {
        int room = MAX_SONGS - Store.get().mine.size();
        String owner = Store.user().getUid();
        WORK.execute(() -> {
            List<String> failed = new ArrayList<>();
            int added = 0;
            for (Uri uri : files) {
                String name = nameOf(uri);
                try {
                    if (added >= room) throw new IOException("Already at " + MAX_SONGS + " songs");
                    Song s = read(uri, name);
                    MAIN.post(() -> publish(s, owner));
                    added++;
                } catch (IOException | RuntimeException e) {
                    Log.w("SongDao", "Couldn't add " + name, e);
                    failed.add(name);
                }
            }
            int n = added;
            MAIN.post(() -> done.done(n, failed));
        });
    }

    private static String nameOf(Uri uri) {
        try (Cursor c = App.context().getContentResolver().query(uri, new String[]{OpenableColumns.DISPLAY_NAME}, null, null, null)) {
            if (c != null && c.moveToFirst() && c.getString(0) != null) return c.getString(0);
        } catch (RuntimeException ignored) {
            // Some apps don't share the file name.
        }
        String last = uri.getLastPathSegment();
        return last == null ? "New song" : last;
    }

    private static Song read(Uri uri, String name) throws IOException {
        Context c = App.context();
        ContentResolver files = c.getContentResolver();
        Song s = new Song();
        s.id = "mine-" + UUID.randomUUID().toString().replace("-", "").substring(0, 12);
        File to = file(s.id);
        File dir = to.getParentFile();
        if (!dir.isDirectory() && !dir.mkdirs()) throw new IOException("Couldn't create the music folder");
        try (InputStream in = files.openInputStream(uri); OutputStream out = new FileOutputStream(to)) {
            if (in == null) throw new IOException("Couldn't open the file");
            byte[] buf = new byte[65536];
            for (int n; (n = in.read(buf)) > 0; ) {
                s.size += n;
                if (s.size > MAX_BYTES) throw new IOException("The file is over 25 MB");
                out.write(buf, 0, n);
            }
        } catch (IOException | RuntimeException e) {
            to.delete();
            throw e;
        }
        try {
            Analyser.measure(to, s);
        } catch (IOException | RuntimeException e) {
            to.delete();
            throw e;
        }
        String base = name.replaceFirst("\\.[^.]+$", "").replace('_', ' ').trim();
        if (base.isEmpty()) base = name;
        int cut = base.indexOf(" - ");
        s.title = clip(cut > 0 && !base.substring(cut + 3).trim().isEmpty() ? base.substring(cut + 3).trim() : base);
        s.artist = clip(cut > 0 ? base.substring(0, cut).trim() : "Unknown artist");
        s.colors = Catalog.paletteFor(base);
        s.at = System.currentTimeMillis();
        s.mine = true;
        return s;
    }

    private static String clip(String s) {
        return s.substring(0, Math.min(200, s.length()));
    }

    private static void publish(Song s, String owner) {
        if (Store.user() == null || !Store.user().getUid().equals(owner)) {
            deleteFiles(s);
            return;
        }
        Set<String> here = new HashSet<>(Store.get().here);
        here.add(s.id);
        Store.get().here = here;
        WriteBatch batch = Store.db().batch();
        batch.update(Store.userDoc(), "uploads", FieldValue.arrayUnion(s.id));
        batch.set(Store.under("songs").document(s.id), s.toMap());
        batch.commit().addOnFailureListener(UserDao::refused);
    }

    /** Uploads songs still waiting on this device, for example because the connection dropped while adding them. */
    public static void uploadRest() {
        if (!App.UPLOAD || Store.user() == null) return;
        for (Song s : Store.get().mine) {
            if (s.cloud || !file(s.id).exists() || !uploading.add(s.id)) continue;
            DocumentReference doc = Store.under("songs").document(s.id);
            remote(s).putFile(Uri.fromFile(file(s.id)), new StorageMetadata.Builder().setContentType("audio/mpeg").build())
                    .onSuccessTask(x -> doc.update("cloud", true))
                    .addOnCompleteListener(t -> {
                        uploading.remove(s.id);
                        if (!t.isSuccessful()) Log.w("SongDao", "Couldn't upload yet: " + s.title, t.getException());
                    });
        }
    }

    public static void edit(Song s, String title, String artist, String genre) {
        Map<String, Object> m = UserDao.map("title", clip(title.trim()), "artist", artist.trim().isEmpty() ? "Unknown artist" : clip(artist.trim()), "genre", genre);
        Store.under("songs").document(s.id).update(m).addOnFailureListener(UserDao::refused);
    }

    public static void delete(Song s) {
        WriteBatch batch = Store.db().batch();
        batch.delete(Store.under("songs").document(s.id));
        Map<String, Object> m = UserDao.map("uploads", FieldValue.arrayRemove(s.id), "likes", FieldValue.arrayRemove(s.id), "recent", FieldValue.arrayRemove(s.id));
        if (Store.get().last != null && s.id.equals(Store.get().last.id)) m.put("last", null);
        batch.update(Store.userDoc(), m);
        for (Playlist p : Store.get().playlists) if (p.songs.contains(s.id)) batch.update(Store.under("playlists").document(p.id), "songs", FieldValue.arrayRemove(s.id));
        batch.commit().addOnFailureListener(UserDao::refused);
        deleteFiles(s);
    }
}
