package vn.music143;

import android.app.Application;
import android.content.Context;
import android.content.SharedPreferences;
import android.widget.Toast;

import androidx.appcompat.app.AppCompatDelegate;

import com.google.firebase.auth.FirebaseAuth;
import com.google.firebase.firestore.FirebaseFirestore;
import com.google.firebase.storage.FirebaseStorage;

import vn.music143.data.Catalog;
import vn.music143.data.Store;

public class App extends Application {
    /** Bật Storage trong Firebase (cần gói Blaze) rồi đổi thành true thì nhạc tự thêm sẽ được tải lên. */
    public static final boolean UPLOAD = BuildConfig.THU;

    private static App app;
    private static Toast toast;

    public static Context context() {
        return app;
    }

    /** Lựa chọn riêng của máy này, ví dụ giao diện tối hay sáng. */
    public static SharedPreferences prefs() {
        return app.getSharedPreferences("music143", MODE_PRIVATE);
    }

    public static boolean dark() {
        return prefs().getBoolean("dark", true);
    }

    public static void setDark(boolean on) {
        prefs().edit().putBoolean("dark", on).apply();
        applyTheme();
    }

    private static void applyTheme() {
        AppCompatDelegate.setDefaultNightMode(dark() ? AppCompatDelegate.MODE_NIGHT_YES : AppCompatDelegate.MODE_NIGHT_NO);
    }

    public static void say(String text) {
        if (toast != null) toast.cancel();
        toast = Toast.makeText(app, text, Toast.LENGTH_LONG);
        toast.show();
    }

    @Override
    public void onCreate() {
        super.onCreate();
        app = this;
        applyTheme();
        if (BuildConfig.THU) {
            FirebaseAuth.getInstance().useEmulator("10.0.2.2", 9099);
            FirebaseFirestore.getInstance().useEmulator("10.0.2.2", 8180);
            FirebaseStorage.getInstance().useEmulator("10.0.2.2", 9199);
        }
        // Email xác nhận và đặt lại mật khẩu gửi bằng tiếng Việt, giống bản web.
        FirebaseAuth.getInstance().setLanguageCode("vi");
        Catalog.load(this);
        Store.get().start();
    }
}
