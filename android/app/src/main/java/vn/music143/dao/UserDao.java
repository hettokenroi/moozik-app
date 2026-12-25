package vn.music143.dao;

import android.os.Build;
import android.util.Patterns;

import com.google.android.gms.tasks.Task;
import com.google.android.gms.tasks.Tasks;
import com.google.firebase.auth.AuthCredential;
import com.google.firebase.auth.EmailAuthProvider;
import com.google.firebase.auth.FirebaseAuth;
import com.google.firebase.auth.FirebaseUser;
import com.google.firebase.auth.GoogleAuthProvider;
import com.google.firebase.auth.UserInfo;
import com.google.firebase.firestore.DocumentSnapshot;
import com.google.firebase.firestore.WriteBatch;

import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.TimeUnit;

import vn.music143.App;
import vn.music143.data.Store;
import vn.music143.model.Song;

/** The person's account and profile. */
public final class UserDao {
    private UserDao() {}

    private static String newName = "";

    private static FirebaseAuth auth() {
        return FirebaseAuth.getInstance();
    }

    /* ---------- Checking fields ---------- */

    private static Fail badName(String name) {
        return name.trim().length() < 2 ? new Fail(Fail.Field.NAME, "Your name needs at least 2 characters.") : null;
    }

    private static Fail badEmail(String email) {
        return Patterns.EMAIL_ADDRESS.matcher(email.trim()).matches() ? null : new Fail(Fail.Field.EMAIL, "That email doesn't look right. Example: name@gmail.com.");
    }

    private static Fail badPassword(String password) {
        return password.length() < 6 ? new Fail(Fail.Field.PASSWORD, "Your password needs at least 6 characters.") : null;
    }

    private static Fail first(Fail... fails) {
        for (Fail f : fails) if (f != null) return f;
        return null;
    }

    private static void finish(Task<?> task, Fail.Field password, Fail.Done done) {
        task.addOnCompleteListener(t -> done.done(t.isSuccessful() ? null : Fail.of(t.getException(), password)));
    }

    /* ---------- Signing up and in ---------- */

    public static void register(String name, String email, String password, Fail.Done done) {
        Fail bad = first(badName(name), badEmail(email), badPassword(password));
        if (bad != null) {
            done.done(bad);
            return;
        }
        newName = name.trim();
        finish(auth().createUserWithEmailAndPassword(email.trim(), password).addOnSuccessListener(r -> r.getUser().sendEmailVerification()), Fail.Field.PASSWORD, fail -> {
            if (fail != null) newName = "";
            done.done(fail);
        });
    }

    public static void login(String email, String password, Fail.Done done) {
        Fail bad = first(badEmail(email), password.isEmpty() ? new Fail(Fail.Field.PASSWORD, "Enter your password.") : null);
        if (bad != null) done.done(bad);
        else finish(auth().signInWithEmailAndPassword(email.trim(), password), Fail.Field.PASSWORD, done);
    }

    public static void loginGoogle(String idToken, Fail.Done done) {
        finish(auth().signInWithCredential(GoogleAuthProvider.getCredential(idToken, null)), Fail.Field.FORM, done);
    }

    public static void sendReset(String email, Fail.Done done) {
        Fail bad = badEmail(email);
        if (bad != null) {
            done.done(bad);
            return;
        }
        // Never reveal which emails have accounts, so strangers can't probe for them.
        finish(auth().sendPasswordResetEmail(email.trim()), Fail.Field.OLD, f -> done.done(f != null && f.field == Fail.Field.OLD ? null : f));
    }

    /** Waits until the last position is saved before logging out. Offline, it only waits two seconds. */
    public static void logout() {
        Tasks.withTimeout(Store.db().waitForPendingWrites(), 2, TimeUnit.SECONDS).addOnCompleteListener(t -> auth().signOut());
    }

    /* ---------- Profile ---------- */

    static Map<String, Object> map(Object... kv) {
        Map<String, Object> m = new HashMap<>();
        for (int i = 0; i < kv.length; i += 2) m.put((String) kv[i], kv[i + 1]);
        return m;
    }

    public static Map<String, Object> notice(String kind, String detail) {
        return map("kind", kind, "detail", detail, "at", System.currentTimeMillis());
    }

    /** The name of this phone, kept in the profile to tell when a new device signs in. */
    public static String device() {
        String name = ("Moozik App on " + phone()).trim();
        return name.substring(0, Math.min(100, name.length()));
    }

    public static String phone() {
        return Build.MANUFACTURER + " " + Build.MODEL;
    }

    public static void createProfile() {
        FirebaseUser u = Store.user();
        if (u == null) return;
        String name = !newName.isEmpty() ? newName : u.getDisplayName() != null && !u.getDisplayName().trim().isEmpty() ? u.getDisplayName().trim()
                : u.getEmail() != null ? u.getEmail().split("@")[0] : "New listener";
        newName = "";
        long now = System.currentTimeMillis();
        WriteBatch batch = Store.db().batch();
        batch.set(Store.userDoc(), map("name", name.substring(0, Math.min(60, name.length())), "photo", null, "likes", Collections.emptyList(), "saved", Collections.emptyList(),
                "plays", Collections.emptyMap(), "recent", Collections.emptyList(), "places", Collections.emptyList(), "last", null, "shuffle", false, "repeat", "off",
                "seen", now - 1, "devices", Collections.singletonList(device()), "uploads", Collections.emptyList(), "created", now));
        batch.set(Store.under("notices").document(), notice("welcome", ""));
        batch.commit().addOnFailureListener(UserDao::refused);
    }

    public static void refused(Exception e) {
        android.util.Log.e("Dao", "Firebase refused the change", e);
        if (Store.user() != null) App.say("Firebase didn't accept that change. Try again later.");
    }

    static void save(Map<String, Object> fields) {
        if (Store.user() != null) Store.userDoc().update(fields).addOnFailureListener(UserDao::refused);
    }

    public static Fail rename(String name) {
        Fail bad = badName(name);
        if (bad == null) save(map("name", name.trim()));
        return bad;
    }

    /** A picture already cropped to a square and compressed, as "data:image/jpeg;base64,...". Null removes the photo. */
    public static void setPhoto(String data) {
        save(map("photo", data));
    }

    public static void setMode(boolean shuffle, String repeat) {
        save(map("shuffle", shuffle, "repeat", repeat));
    }

    public static void setSeen() {
        save(map("seen", System.currentTimeMillis()));
    }

    /* ---------- Password and account deletion ---------- */

    public static boolean hasPassword() {
        FirebaseUser u = Store.user();
        if (u != null) for (UserInfo p : u.getProviderData()) if (EmailAuthProvider.PROVIDER_ID.equals(p.getProviderId())) return true;
        return false;
    }

    public static void changePassword(String old, String password, Fail.Done done) {
        Fail bad = badPassword(password);
        FirebaseUser u = Store.user();
        if (bad != null || u == null) {
            done.done(bad);
            return;
        }
        Task<Void> ready = hasPassword() ? u.reauthenticate(EmailAuthProvider.getCredential(u.getEmail(), old.isEmpty() ? " " : old)) : Tasks.forResult(null);
        finish(ready.onSuccessTask(x -> u.updatePassword(password)), Fail.Field.OLD, fail -> {
            if (fail == null) Store.under("notices").add(notice("password", ""));
            done.done(fail);
        });
    }

    /** The email only changes after the person opens the link sent to the new address. */
    public static void changeEmail(String email, String password, Fail.Done done) {
        Fail bad = badEmail(email);
        FirebaseUser u = Store.user();
        if (bad != null || u == null) done.done(bad);
        else finish(u.reauthenticate(EmailAuthProvider.getCredential(u.getEmail(), password.isEmpty() ? " " : password)).onSuccessTask(x -> u.verifyBeforeUpdateEmail(email.trim())), Fail.Field.OLD, done);
    }

    public static void resendVerification(Fail.Done done) {
        if (Store.user() != null) finish(Store.user().sendEmailVerification(), Fail.Field.FORM, done);
    }

    /** Google accounts pass a fresh {@code idToken}, email accounts pass the password. */
    public static void deleteAccount(String password, String idToken, Fail.Done done) {
        FirebaseUser u = Store.user();
        if (u == null) return;
        AuthCredential proof = idToken != null ? GoogleAuthProvider.getCredential(idToken, null)
                : EmailAuthProvider.getCredential(u.getEmail(), password.isEmpty() ? " " : password);
        List<Song> songs = new ArrayList<>(Store.get().mine);
        finish(u.reauthenticate(proof).onSuccessTask(x -> {
            for (Song s : songs) SongDao.deleteFiles(s);
            return Tasks.whenAll(clear("songs"), clear("playlists"), clear("notices"));
        }).onSuccessTask(x -> {
            Store.get().close();
            return Store.userDoc().delete();
        }).onSuccessTask(x -> u.delete()), Fail.Field.OLD, done);
    }

    private static Task<Void> clear(String name) {
        return Store.under(name).get().onSuccessTask(all -> {
            WriteBatch batch = Store.db().batch();
            for (DocumentSnapshot d : all.getDocuments()) batch.delete(d.getReference());
            return batch.commit();
        });
    }
}
