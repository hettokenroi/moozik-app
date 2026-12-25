package vn.music143.ui;

import android.content.Intent;
import android.os.Bundle;
import android.view.View;

import androidx.annotation.Nullable;
import androidx.appcompat.app.AppCompatActivity;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;

import vn.music143.data.Store;

/** What the log in and sign up pages share. */
abstract class AuthActivity extends AppCompatActivity {
    @Override
    protected void onCreate(@Nullable Bundle saved) {
        Ui.edge(this);
        super.onCreate(saved);
    }

    protected void show(View root) {
        setContentView(root);
        ViewCompat.setOnApplyWindowInsetsListener(root, (v, all) -> {
            Insets in = all.getInsets(WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout() | WindowInsetsCompat.Type.ime());
            v.setPadding(in.left, in.top, in.right, in.bottom);
            return all;
        });
        // Once signed in and the profile has loaded, open the app.
        Store.get().live().observe(this, s -> {
            if (s.phase != Store.Phase.IN || isFinishing()) return;
            startActivity(new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_CLEAR_TASK | Intent.FLAG_ACTIVITY_NEW_TASK));
            finish();
        });
    }
}
