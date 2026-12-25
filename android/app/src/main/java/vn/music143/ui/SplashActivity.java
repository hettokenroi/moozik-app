package vn.music143.ui;

import android.content.Intent;
import android.os.Bundle;
import android.os.SystemClock;
import android.view.animation.LinearInterpolator;

import androidx.annotation.Nullable;
import androidx.appcompat.app.AppCompatActivity;

import vn.music143.data.Store;
import vn.music143.databinding.ActivitySplashBinding;

/** The splash screen: the logo spins while the app checks whether someone is signed in. */
public class SplashActivity extends AppCompatActivity {
    private static final long SHOW = 900;

    @Override
    protected void onCreate(@Nullable Bundle saved) {
        Ui.edge(this);
        super.onCreate(saved);
        ActivitySplashBinding ui = ActivitySplashBinding.inflate(getLayoutInflater());
        setContentView(ui.getRoot());
        ui.logo.animate().rotationBy(3600).setDuration(18000).setInterpolator(new LinearInterpolator());
        long start = SystemClock.uptimeMillis();
        Store.get().live().observe(this, s -> {
            if (s.phase == Store.Phase.LOADING) return;
            ui.getRoot().postDelayed(this::leave, Math.max(0, start + SHOW - SystemClock.uptimeMillis()));
        });
    }

    private void leave() {
        if (isFinishing() || isDestroyed()) return;
        startActivity(new Intent(this, Store.get().phase == Store.Phase.IN ? MainActivity.class : LoginActivity.class));
        finish();
    }
}
