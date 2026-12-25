package vn.music143.ui;

import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Matrix;
import android.media.ExifInterface;
import android.net.Uri;
import android.util.Base64;
import android.view.LayoutInflater;
import android.view.ViewGroup;
import android.widget.LinearLayout;

import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.PickVisualMediaRequest;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.annotation.DrawableRes;

import com.google.android.material.dialog.MaterialAlertDialogBuilder;
import com.google.firebase.auth.FirebaseUser;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.List;

import vn.music143.App;
import vn.music143.R;
import vn.music143.dao.Fail;
import vn.music143.dao.UserDao;
import vn.music143.data.Groups;
import vn.music143.data.Store;
import vn.music143.data.Text;
import vn.music143.databinding.FragmentProfileBinding;
import vn.music143.databinding.ItemMenuBinding;
import vn.music143.model.SongGroup;

/** The profile page: profile, library, dark theme and account actions. */
public class ProfileFragment extends Page<FragmentProfileBinding> {
    private static final int SIDE = 320;

    private final ActivityResultLauncher<PickVisualMediaRequest> pick = registerForActivityResult(new ActivityResultContracts.PickVisualMedia(), this::photo);
    private ItemMenuBinding likes;
    private ItemMenuBinding lists;
    private ItemMenuBinding mine;
    private ItemMenuBinding name;
    private ItemMenuBinding email;
    private ItemMenuBinding verify;
    private ItemMenuBinding password;
    private Shelf artists;
    private Shelf albums;

    @Override
    protected FragmentProfileBinding inflate(LayoutInflater i, ViewGroup p) {
        return FragmentProfileBinding.inflate(i, p, false);
    }

    private ItemMenuBinding row(LinearLayout parent, @DrawableRes int icon, String title, Runnable run) {
        ItemMenuBinding v = ItemMenuBinding.inflate(getLayoutInflater(), parent, true);
        v.icon.setImageResource(icon);
        v.title.setText(title);
        v.getRoot().setOnClickListener(x -> run.run());
        return v;
    }

    @Override
    protected void setup() {
        Ui.padTop(ui.getRoot());
        ui.avatar.setOnClickListener(v -> editPhoto());
        likes = row(ui.library, R.drawable.ic_heart, "Liked songs", () -> main().open("/liked"));
        lists = row(ui.library, R.drawable.ic_playlist, "My playlists", () -> main().open("/playlist"));
        mine = row(ui.library, R.drawable.ic_upload, "My music", () -> main().open("/my-music"));
        artists = new Shelf(ui.shelves);
        albums = new Shelf(ui.shelves);

        ui.dark.setChecked(App.dark());
        ui.dark.setOnCheckedChangeListener((v, on) -> {
            if (on != App.dark()) App.setDark(on);
        });
        name = row(ui.settings, R.drawable.ic_edit, "Your name", this::editName);
        email = row(ui.settings, R.drawable.ic_mail, "Email", this::editEmail);
        verify = row(ui.settings, R.drawable.ic_mail, "Email not confirmed", () -> UserDao.resendVerification(f -> App.say(f == null ? "Confirmation sent. Open the link in the email." : f.text)));
        verify.sub.setText("Tap to resend the confirmation email");
        password = row(ui.settings, R.drawable.ic_key, "Change password", this::editPassword);
        ui.logout.setOnClickListener(v -> main().logout());
        ui.delete.setOnClickListener(v -> deleteAccount());
    }

    @Override
    protected void render() {
        Store s = Store.get();
        FirebaseUser u = Store.user();
        if (u == null) return;
        boolean has = UserDao.hasPassword();
        Ui.avatar(ui.photo, s.name, s.photo);
        ui.name.setText(s.name);
        ui.email.setText(u.getEmail());
        List<SongGroup> round = new ArrayList<>();
        List<SongGroup> square = new ArrayList<>();
        for (SongGroup g : Groups.of(Groups.saved())) (g.round ? round : square).add(g);
        ui.facts.setText(Text.many(s.playlists.size(), "playlist") + ", " + Text.many(s.likes.size(), "liked song") + ", following " + Text.many(round.size(), "artist"));
        likes.sub.setText(Groups.count(s.pick(s.likes).size()));
        lists.sub.setText(s.playlists.isEmpty() ? "No playlists yet" : Text.many(s.playlists.size(), "playlist"));
        mine.sub.setText(s.mine.isEmpty() ? "Add MP3, M4A or WAV files from this device" : Groups.count(s.mine.size()));
        artists.groups("Following", round);
        albums.groups("Saved albums", square);
        name.sub.setText(s.name);
        email.sub.setText(u.getEmail());
        Ui.show(email.end, has);
        email.getRoot().setClickable(has);
        Ui.show(verify.getRoot(), has && !u.isEmailVerified());
        password.title.setText(has ? "Change password" : "Set a password");
        password.sub.setText(has ? "Other devices will have to log in again" : "So you can also log in with your email");
    }

    /* ---------- Editing the profile ---------- */

    private void editName() {
        Dialogs.form(requireActivity(), "Your name", null, "Save").field(Fail.Field.NAME, "Name", Store.get().name, Dialogs.TEXT)
                .show((form, done) -> done.done(UserDao.rename(form.get(0))));
    }

    private void editPhoto() {
        PickVisualMediaRequest images = new PickVisualMediaRequest.Builder().setMediaType(ActivityResultContracts.PickVisualMedia.ImageOnly.INSTANCE).build();
        if (Store.get().photo == null) {
            pick.launch(images);
            return;
        }
        new MaterialAlertDialogBuilder(requireActivity()).setTitle("Profile photo")
                .setPositiveButton("Choose another", (d, x) -> pick.launch(images)).setNegativeButton("Remove photo", (d, x) -> UserDao.setPhoto(null)).show();
    }

    private void photo(Uri uri) {
        if (uri == null) return;
        try {
            UserDao.setPhoto(square(uri));
        } catch (IOException | RuntimeException e) {
            App.say("Couldn't open that picture. Choose another one.");
        }
    }

    /** Crops the middle square and shrinks it, so the picture fits in the Firestore profile. */
    private String square(Uri uri) throws IOException {
        BitmapFactory.Options o = new BitmapFactory.Options();
        o.inJustDecodeBounds = true;
        try (InputStream in = requireContext().getContentResolver().openInputStream(uri)) {
            BitmapFactory.decodeStream(in, null, o);
        }
        o.inJustDecodeBounds = false;
        o.inSampleSize = Math.max(1, Integer.highestOneBit(Math.max(1, Math.min(o.outWidth, o.outHeight) / SIDE)));
        Bitmap b;
        try (InputStream in = requireContext().getContentResolver().openInputStream(uri)) {
            b = BitmapFactory.decodeStream(in, null, o);
        }
        if (b == null) throw new IOException("Not a picture");
        int side = Math.min(b.getWidth(), b.getHeight());
        Matrix m = new Matrix();
        m.setScale((float) SIDE / side, (float) SIDE / side);
        m.postRotate(turn(uri));
        b = Bitmap.createBitmap(b, (b.getWidth() - side) / 2, (b.getHeight() - side) / 2, side, side, m, true);
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        b.compress(Bitmap.CompressFormat.JPEG, 82, out);
        return "data:image/jpeg;base64," + Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP);
    }

    /** Portrait photos are often stored sideways along with a rotation angle. */
    private int turn(Uri uri) throws IOException {
        try (InputStream in = requireContext().getContentResolver().openInputStream(uri)) {
            switch (new ExifInterface(in).getAttributeInt(ExifInterface.TAG_ORIENTATION, 1)) {
                case ExifInterface.ORIENTATION_ROTATE_90: return 90;
                case ExifInterface.ORIENTATION_ROTATE_180: return 180;
                case ExifInterface.ORIENTATION_ROTATE_270: return 270;
                default: return 0;
            }
        }
    }

    /* ---------- Account ---------- */

    private void editEmail() {
        Dialogs.form(requireActivity(), "Change email", "Your email only changes after you open the link sent to the new address.", "Send link")
                .field(Fail.Field.EMAIL, "New email", "", Dialogs.EMAIL).field(Fail.Field.OLD, "Current password", "", Dialogs.PASSWORD)
                .show((form, done) -> UserDao.changeEmail(form.get(0), form.get(1), fail -> {
                    if (fail == null) App.say("Email sent to " + form.get(0).trim() + ".");
                    done.done(fail);
                }));
    }

    private void editPassword() {
        boolean has = UserDao.hasPassword();
        String title = has ? "Change password" : "Set a password";
        Dialogs.Form f = Dialogs.form(requireActivity(), title, "Your new password needs at least 6 characters.", title);
        if (has) f.field(Fail.Field.OLD, "Current password", "", Dialogs.PASSWORD);
        f.field(Fail.Field.PASSWORD, "New password", "", Dialogs.PASSWORD).show((form, done) -> UserDao.changePassword(has ? form.get(0) : "", form.get(has ? 1 : 0), fail -> {
            if (fail == null) App.say(has ? "Password changed." : "Password set.");
            done.done(fail);
        }));
    }

    private void deleteAccount() {
        String text = "Your playlists, liked songs and the music you added will all be deleted. This can't be undone.";
        if (!UserDao.hasPassword()) {
            Dialogs.confirm(requireActivity(), "Delete account?", text + " You'll pick your Google account again to confirm.", "Delete forever",
                    () -> GoogleLogin.ask(requireActivity(), token -> UserDao.deleteAccount("", token, this::deleted)));
            return;
        }
        Dialogs.form(requireActivity(), "Delete account?", text, "Delete forever").field(Fail.Field.OLD, "Enter your password to confirm", "", Dialogs.PASSWORD).danger()
                .show((form, done) -> UserDao.deleteAccount(form.get(0), null, fail -> {
                    deleted(fail);
                    done.done(fail);
                }));
    }

    private void deleted(Fail fail) {
        if (fail == null) App.say("Account deleted.");
        else if (!UserDao.hasPassword()) App.say(fail.text);
    }
}
