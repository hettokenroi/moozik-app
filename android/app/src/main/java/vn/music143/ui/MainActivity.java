package vn.music143.ui;

import android.content.Intent;
import android.content.res.ColorStateList;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.View;

import androidx.activity.OnBackPressedCallback;
import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import androidx.appcompat.app.AppCompatActivity;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import androidx.fragment.app.Fragment;
import androidx.fragment.app.FragmentManager;

import vn.music143.App;
import vn.music143.R;
import vn.music143.dao.UserDao;
import vn.music143.data.Store;
import vn.music143.data.Text;
import vn.music143.databinding.ActivityMainBinding;
import vn.music143.model.Song;
import vn.music143.player.Music;

/** The app's frame: three tabs at the bottom, the mini player, and the full player that slides over them. */
public class MainActivity extends AppCompatActivity {
    public static final String OPEN_PLAYER = "open_player";

    private final Handler clock = new Handler(Looper.getMainLooper());
    private ActivityMainBinding ui;
    private OnBackPressedCallback toHome;
    private boolean typing;

    private final Runnable tick = new Runnable() {
        @Override
        public void run() {
            line();
            if (Music.playing()) clock.postDelayed(this, 500);
        }
    };

    @Override
    protected void onCreate(@Nullable Bundle saved) {
        Ui.edge(this);
        super.onCreate(saved);
        ui = ActivityMainBinding.inflate(getLayoutInflater());
        setContentView(ui.getRoot());
        // The bottom bar doesn't make room by itself, so the outer frame handles it once, keyboard included.
        ViewCompat.setOnApplyWindowInsetsListener(ui.tabs, (v, all) -> all);
        ViewCompat.setOnApplyWindowInsetsListener(ui.shell, (v, all) -> {
            Insets bars = Ui.bars(all);
            Insets keys = all.getInsets(WindowInsetsCompat.Type.ime());
            v.setPadding(bars.left, 0, bars.right, Math.max(bars.bottom, keys.bottom));
            typing = keys.bottom > bars.bottom;
            Ui.show(ui.tabs, !typing);
            mini();
            return all;
        });
        ui.mini.miniRoot.setClipToOutline(true);
        ui.mini.miniRoot.setOnClickListener(v -> openPlayer());
        ui.mini.play.setOnClickListener(v -> Music.toggle());

        FragmentManager fm = getSupportFragmentManager();
        if (saved == null) fm.beginTransaction().replace(R.id.content, new HomeFragment()).commit();
        ui.tabs.setOnItemSelectedListener(item -> {
            tab(item.getItemId());
            return true;
        });
        ui.tabs.setOnItemReselectedListener(item -> fm.popBackStack(null, FragmentManager.POP_BACK_STACK_INCLUSIVE));
        toHome = new OnBackPressedCallback(false) {
            @Override
            public void handleOnBackPressed() {
                ui.tabs.setSelectedItemId(R.id.tab_home);
            }
        };
        getOnBackPressedDispatcher().addCallback(this, toHome);
        fm.addOnBackStackChangedListener(() -> {
            back();
            tintBars();
            cover();
        });

        Store.get().live().observe(this, s -> {
            if (s.phase == Store.Phase.OUT) {
                Music.leave();
                startActivity(new Intent(this, LoginActivity.class).addFlags(Intent.FLAG_ACTIVITY_CLEAR_TASK | Intent.FLAG_ACTIVITY_NEW_TASK));
                finish();
                return;
            }
            Music.restore();
            mini();
        });
        Music.live().observe(this, n -> {
            mini();
            clock.removeCallbacks(tick);
            clock.post(tick);
        });
        if (saved == null && getIntent().getBooleanExtra(OPEN_PLAYER, false)) openPlayer();
    }

    @Override
    protected void onPostCreate(@Nullable Bundle saved) {
        super.onPostCreate(saved);
        back();
        cover();
    }

    @Override
    protected void onNewIntent(@NonNull Intent intent) {
        super.onNewIntent(intent);
        if (intent.getBooleanExtra(OPEN_PLAYER, false)) openPlayer();
    }

    @Override
    protected void onStart() {
        super.onStart();
        Music.connect(this);
        clock.post(tick);
    }

    @Override
    protected void onStop() {
        super.onStop();
        clock.removeCallbacks(tick);
        Music.disconnect();
    }

    /* ---------- Changing pages ---------- */

    private void back() {
        toHome.setEnabled(getSupportFragmentManager().getBackStackEntryCount() == 0 && ui.tabs.getSelectedItemId() != R.id.tab_home);
    }

    private void tab(int id) {
        FragmentManager fm = getSupportFragmentManager();
        fm.popBackStack(null, FragmentManager.POP_BACK_STACK_INCLUSIVE);
        Fragment f = id == R.id.tab_home ? new HomeFragment() : id == R.id.tab_search ? new SearchFragment() : new ProfileFragment();
        fm.beginTransaction().setReorderingAllowed(true).replace(R.id.content, f).commit();
        ui.tabs.post(this::back);
    }

    /** Opens a page by its address, for example "/album/christmas-eve" or "/search". */
    public void open(String to) {
        FragmentManager fm = getSupportFragmentManager();
        if (fm.isStateSaved()) return;
        closePlayer();
        int tab = to.equals("/") ? R.id.tab_home : to.equals("/search") ? R.id.tab_search : to.equals("/profile") ? R.id.tab_profile : 0;
        if (tab != 0) {
            ui.tabs.setSelectedItemId(tab);
            return;
        }
        Fragment now = fm.findFragmentById(R.id.content);
        if (now instanceof SongListFragment && ((SongListFragment) now).to().equals(to)) return;
        Fragment f = to.equals("/notifications") ? new NoticeFragment() : to.equals("/playlist") ? new UserPlaylistFragment() : SongListFragment.of(to);
        fm.beginTransaction().setReorderingAllowed(true).setCustomAnimations(android.R.anim.fade_in, android.R.anim.fade_out, android.R.anim.fade_in, android.R.anim.fade_out)
                .replace(R.id.content, f).addToBackStack(null).commit();
    }

    private MusicFragment player() {
        return (MusicFragment) getSupportFragmentManager().findFragmentById(R.id.overlay);
    }

    /** While the player covers everything, screen readers skip the page underneath. */
    private void cover() {
        ui.shell.setImportantForAccessibility(player() != null ? View.IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS : View.IMPORTANT_FOR_ACCESSIBILITY_AUTO);
    }

    private void openPlayer() {
        FragmentManager fm = getSupportFragmentManager();
        if (player() != null || fm.isStateSaved()) return;
        fm.beginTransaction().setReorderingAllowed(true).setCustomAnimations(R.anim.slide_up, 0, 0, R.anim.slide_down).add(R.id.overlay, new MusicFragment()).addToBackStack("player").commit();
    }

    void closePlayer() {
        if (player() != null) getSupportFragmentManager().popBackStack("player", FragmentManager.POP_BACK_STACK_INCLUSIVE);
    }

    /** Picks light or dark status bar icons, depending on the colour underneath. */
    void tintBars() {
        MusicFragment player = player();
        Fragment now = getSupportFragmentManager().findFragmentById(R.id.content);
        int bg = Ui.color(this, R.color.bg);
        int top = player != null ? player.ground() : now instanceof Page && now.isAdded() ? ((Page<?>) now).ground() : bg;
        WindowInsetsControllerCompat bars = WindowCompat.getInsetsController(getWindow(), ui.getRoot());
        bars.setAppearanceLightStatusBars(Text.on(top) != 0xffffffff);
        bars.setAppearanceLightNavigationBars(Text.on(player != null ? top : bg) != 0xffffffff);
    }

    /* ---------- Mini player ---------- */

    private void mini() {
        Song s = Music.song();
        Ui.show(ui.mini.miniRoot, s != null && !typing);
        if (s == null) return;
        int ink = Text.on(s.colors[0]);
        ui.mini.miniRoot.setBackgroundTintList(ColorStateList.valueOf(s.colors[0]));
        ui.mini.miniRoot.setContentDescription("Open the player: " + s.title + ", " + s.artist);
        ui.mini.cover.show(s);
        ui.mini.title.setText(s.title);
        ui.mini.title.setTextColor(ink);
        ui.mini.artist.setText(s.artist);
        ui.mini.artist.setTextColor(ink);
        Ui.like(ui.mini.like, s, ink);
        ui.mini.play.setImageResource(Music.playing() ? R.drawable.ic_pause : R.drawable.ic_play);
        ui.mini.play.setContentDescription(Music.playing() ? "Pause" : "Play");
        Ui.tint(ui.mini.play, ink);
        ui.mini.line.setProgressTintList(ColorStateList.valueOf(ink));
        ui.mini.line.setProgressBackgroundTintList(ColorStateList.valueOf(Text.alpha(ink, 0.3)));
        line();
    }

    private void line() {
        Song s = Music.song();
        if (s != null) ui.mini.line.setProgress((int) (1000 * Music.now() / s.duration));
    }

    /** Logging out: remember the spot, stop the music, then leave the account. */
    void logout() {
        Music.leave();
        UserDao.logout();
        App.say("Logged out.");
    }
}
