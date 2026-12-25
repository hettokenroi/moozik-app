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
    /** Turn on Storage in Firebase (needs the Blaze plan), then set this to true to upload the music people add. */
    public static final boolean UPLOAD = BuildConfig.DEMO;

    private static App app;
    private static Toast toast;

    public static Context context() {
        return app;
    }

    /** Settings kept on this device only, such as the dark or light theme. */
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
        if (BuildConfig.DEMO) {
            FirebaseAuth.getInstance().useEmulator("10.0.2.2", 9099);
            FirebaseFirestore.getInstance().useEmulator("10.0.2.2", 8180);
            FirebaseStorage.getInstance().useEmulator("10.0.2.2", 9199);
        }
        // Confirmation and password emails are sent in English, like on the web.
        FirebaseAuth.getInstance().setLanguageCode("en");
        Catalog.load(this);
        Store.get().start();
    }
}
