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
import vn.music143.databinding.FragmentProfileBinding;
import vn.music143.databinding.ItemMenuBinding;
import vn.music143.model.SongGroup;

/** Trang cá nhân: hồ sơ, thư viện, giao diện tối và các việc với tài khoản. */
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
        likes = row(ui.library, R.drawable.ic_heart, "Bài đã thích", () -> main().open("/yeu-thich"));
        lists = row(ui.library, R.drawable.ic_playlist, "Playlist của tôi", () -> main().open("/playlist"));
        mine = row(ui.library, R.drawable.ic_upload, "Nhạc của tôi", () -> main().open("/nhac-cua-toi"));
        artists = new Shelf(ui.shelves);
        albums = new Shelf(ui.shelves);

        ui.dark.setChecked(App.dark());
        ui.dark.setOnCheckedChangeListener((v, on) -> {
            if (on != App.dark()) App.setDark(on);
        });
        name = row(ui.settings, R.drawable.ic_edit, "Tên của bạn", this::editName);
        email = row(ui.settings, R.drawable.ic_mail, "Email", this::editEmail);
        verify = row(ui.settings, R.drawable.ic_mail, "Email chưa được xác nhận", () -> UserDao.resendVerification(f -> App.say(f == null ? "Đã gửi thư xác nhận. Bấm đường dẫn trong thư nhé." : f.text)));
        verify.sub.setText("Bấm để nhận lại thư xác nhận");
        password = row(ui.settings, R.drawable.ic_key, "Đổi mật khẩu", this::editPassword);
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
        ui.facts.setText(s.playlists.size() + " playlist, " + s.likes.size() + " bài đã thích, theo dõi " + round.size() + " nghệ sĩ");
        likes.sub.setText(Groups.count(s.pick(s.likes).size()));
        lists.sub.setText(s.playlists.isEmpty() ? "Chưa có playlist nào" : s.playlists.size() + " playlist");
        mine.sub.setText(s.mine.isEmpty() ? "Thêm file MP3, M4A hoặc WAV từ máy" : Groups.count(s.mine.size()));
        artists.groups("Đang theo dõi", round);
        albums.groups("Album đã lưu", square);
        name.sub.setText(s.name);
        email.sub.setText(u.getEmail());
        Ui.show(email.end, has);
        email.getRoot().setClickable(has);
        Ui.show(verify.getRoot(), has && !u.isEmailVerified());
        password.title.setText(has ? "Đổi mật khẩu" : "Đặt mật khẩu");
        password.sub.setText(has ? "Các máy khác sẽ phải đăng nhập lại" : "Để đăng nhập được bằng cả email");
    }

    /* ---------- Sửa hồ sơ ---------- */

    private void editName() {
        Dialogs.form(requireActivity(), "Tên của bạn", null, "Lưu").field(Fail.Field.NAME, "Tên", Store.get().name, Dialogs.TEXT)
                .show((form, done) -> done.done(UserDao.rename(form.get(0))));
    }

    private void editPhoto() {
        PickVisualMediaRequest images = new PickVisualMediaRequest.Builder().setMediaType(ActivityResultContracts.PickVisualMedia.ImageOnly.INSTANCE).build();
        if (Store.get().photo == null) {
            pick.launch(images);
            return;
        }
        new MaterialAlertDialogBuilder(requireActivity()).setTitle("Ảnh đại diện")
                .setPositiveButton("Chọn ảnh khác", (d, x) -> pick.launch(images)).setNegativeButton("Bỏ ảnh", (d, x) -> UserDao.setPhoto(null)).show();
    }

    private void photo(Uri uri) {
        if (uri == null) return;
        try {
            UserDao.setPhoto(square(uri));
        } catch (IOException | RuntimeException e) {
            App.say("Không mở được ảnh này. Chọn ảnh khác nhé.");
        }
    }

    /** Cắt vuông ở giữa và thu nhỏ, để ảnh nằm gọn trong hồ sơ trên Firestore. */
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
        if (b == null) throw new IOException("Không phải ảnh");
        int side = Math.min(b.getWidth(), b.getHeight());
        Matrix m = new Matrix();
        m.setScale((float) SIDE / side, (float) SIDE / side);
        m.postRotate(turn(uri));
        b = Bitmap.createBitmap(b, (b.getWidth() - side) / 2, (b.getHeight() - side) / 2, side, side, m, true);
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        b.compress(Bitmap.CompressFormat.JPEG, 82, out);
        return "data:image/jpeg;base64," + Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP);
    }

    /** Ảnh chụp dọc thường được lưu nằm ngang kèm góc xoay. */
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

    /* ---------- Tài khoản ---------- */

    private void editEmail() {
        Dialogs.form(requireActivity(), "Đổi email", "Email chỉ đổi sau khi bạn bấm đường dẫn trong thư gửi tới địa chỉ mới.", "Gửi thư")
                .field(Fail.Field.EMAIL, "Email mới", "", Dialogs.EMAIL).field(Fail.Field.OLD, "Mật khẩu hiện tại", "", Dialogs.PASSWORD)
                .show((form, done) -> UserDao.changeEmail(form.get(0), form.get(1), fail -> {
                    if (fail == null) App.say("Đã gửi thư tới " + form.get(0).trim() + ".");
                    done.done(fail);
                }));
    }

    private void editPassword() {
        boolean has = UserDao.hasPassword();
        String title = has ? "Đổi mật khẩu" : "Đặt mật khẩu";
        Dialogs.Form f = Dialogs.form(requireActivity(), title, null, title);
        if (has) f.field(Fail.Field.OLD, "Mật khẩu hiện tại", "", Dialogs.PASSWORD);
        f.field(Fail.Field.PASSWORD, "Mật khẩu mới, ít nhất 6 ký tự", "", Dialogs.PASSWORD).show((form, done) -> UserDao.changePassword(has ? form.get(0) : "", form.get(has ? 1 : 0), fail -> {
            if (fail == null) App.say(has ? "Đã đổi mật khẩu." : "Đã đặt mật khẩu.");
            done.done(fail);
        }));
    }

    private void deleteAccount() {
        String text = "Playlist, bài đã thích và nhạc bạn đã thêm sẽ bị xoá hết, không lấy lại được.";
        if (!UserDao.hasPassword()) {
            Dialogs.confirm(requireActivity(), "Xoá tài khoản?", text + " Bạn sẽ chọn lại tài khoản Google để xác nhận.", "Xoá vĩnh viễn",
                    () -> GoogleLogin.ask(requireActivity(), token -> UserDao.deleteAccount("", token, this::deleted)));
            return;
        }
        Dialogs.form(requireActivity(), "Xoá tài khoản?", text, "Xoá vĩnh viễn").field(Fail.Field.OLD, "Nhập mật khẩu để xác nhận", "", Dialogs.PASSWORD).danger()
                .show((form, done) -> UserDao.deleteAccount(form.get(0), null, fail -> {
                    deleted(fail);
                    done.done(fail);
                }));
    }

    private void deleted(Fail fail) {
        if (fail == null) App.say("Đã xoá tài khoản.");
        else if (!UserDao.hasPassword()) App.say(fail.text);
    }
}
