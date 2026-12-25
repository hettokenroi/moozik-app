package vn.music143.ui;

import android.content.res.ColorStateList;
import android.os.Handler;
import android.os.Looper;
import android.view.LayoutInflater;
import android.view.ViewGroup;
import android.widget.ImageButton;
import android.widget.SeekBar;
import android.widget.TextView;

import androidx.core.view.ViewCompat;

import java.util.List;
import java.util.Locale;

import vn.music143.R;
import vn.music143.art.DiscView;
import vn.music143.data.Text;
import vn.music143.databinding.FragmentMusicBinding;
import vn.music143.model.Place;
import vn.music143.model.Song;
import vn.music143.player.Music;

/** The full-screen player: spinning disc, seeking, changing songs, shuffle, repeat. */
public class MusicFragment extends Page<FragmentMusicBinding> {
    private final Handler clock = new Handler(Looper.getMainLooper());
    private boolean dragging;

    private final Runnable tick = new Runnable() {
        @Override
        public void run() {
            time();
            if (Music.playing()) clock.postDelayed(this, 250);
        }
    };

    @Override
    int ground() {
        Song s = Music.song();
        return s == null ? super.ground() : s.colors[0];
    }

    @Override
    protected FragmentMusicBinding inflate(LayoutInflater i, ViewGroup p) {
        return FragmentMusicBinding.inflate(i, p, false);
    }

    @Override
    protected void setup() {
        ViewCompat.setOnApplyWindowInsetsListener(ui.getRoot(), (v, all) -> {
            v.setPadding(0, Ui.bars(all).top, 0, Ui.bars(all).bottom);
            return all;
        });
        Ui.askInsets(ui.getRoot());
        ui.close.setOnClickListener(v -> main().closePlayer());
        ui.play.setOnClickListener(v -> Music.toggle());
        ui.prev.setOnClickListener(v -> Music.previous());
        ui.next.setOnClickListener(v -> Music.next());
        ui.shuffle.setOnClickListener(v -> Music.toggleShuffle());
        ui.repeat.setOnClickListener(v -> Music.cycleRepeat());
        ui.queue.setOnClickListener(v -> Sheets.queue(main()));
        ui.upNext.setOnClickListener(v -> Sheets.queue(main()));
        ui.disc.connect(new DiscView.Deck() {
            @Override
            public double now() {
                return Music.now();
            }

            @Override
            public boolean playing() {
                return Music.playing();
            }

            @Override
            public void seek(double seconds) {
                Music.seek(seconds);
            }
        });
        ui.seek.setOnSeekBarChangeListener(new SeekBar.OnSeekBarChangeListener() {
            @Override
            public void onProgressChanged(SeekBar b, int value, boolean user) {
                if (user && Music.song() != null) ui.now.setText(Text.clock(value / 1000.0));
            }

            @Override
            public void onStartTrackingTouch(SeekBar b) {
                dragging = true;
            }

            @Override
            public void onStopTrackingTouch(SeekBar b) {
                dragging = false;
                Music.seek(b.getProgress() / 1000.0);
            }
        });
    }

    @Override
    protected void render() {
        Song s = Music.song();
        if (s == null) return;
        int ink = Text.on(s.colors[0]);
        ui.getRoot().setBackgroundColor(s.colors[0]);
        for (TextView t : new TextView[]{ui.placeKind, ui.placeName, ui.title, ui.artist, ui.now, ui.total, ui.upNext}) t.setTextColor(ink);
        for (ImageButton b : new ImageButton[]{ui.close, ui.more, ui.prev, ui.next, ui.add, ui.queue}) Ui.tint(b, ink);

        Place from = Music.from();
        boolean known = from != null && !from.to.startsWith("/#");
        ui.placeKind.setText(known ? "Playing from " + from.kind.toLowerCase(Locale.ROOT) : "Now playing");
        ui.placeName.setText(known ? from.name : "");
        Ui.show(ui.placeName, known);
        ui.place.setOnClickListener(known ? v -> main().open(from.to) : null);
        ui.place.setClickable(known);

        ui.disc.show(s);
        ui.disc.invalidate();
        ui.title.setText(s.title);
        ui.artist.setText(s.artist);
        ui.artist.setOnClickListener(v -> main().open("/artist/" + Text.slug(s.artist)));
        Ui.like(ui.like, s, ink);
        ui.more.setOnClickListener(v -> Sheets.song(main(), s, null));
        ui.add.setOnClickListener(v -> Sheets.addToPlaylist(main(), s));

        ui.seek.setMax((int) (s.duration * 1000));
        ui.seek.setKeyProgressIncrement(5000);
        ui.seek.setThumbTintList(ColorStateList.valueOf(ink));
        ui.seek.setProgressTintList(ColorStateList.valueOf(ink));
        ui.seek.setProgressBackgroundTintList(ColorStateList.valueOf(Text.alpha(ink, 0.45)));
        ui.total.setText(Text.clock(s.duration));

        ui.play.setBackgroundTintList(ColorStateList.valueOf(ink));
        ui.play.setImageResource(Music.playing() ? R.drawable.ic_pause : R.drawable.ic_play);
        ui.play.setContentDescription(Music.playing() ? "Pause" : "Play");
        Ui.tint(ui.play, s.colors[0]);
        SongListFragment.mode(ui.shuffle, Music.shuffle(), ink);
        String repeat = Music.repeat();
        SongListFragment.mode(ui.repeat, !repeat.equals("off"), ink);
        ui.repeat.setImageResource(repeat.equals("one") ? R.drawable.ic_repeat_one : R.drawable.ic_repeat);
        ui.repeat.setContentDescription(repeat.equals("one") ? "Repeat: one song" : repeat.equals("all") ? "Repeat: whole list" : "Repeat: off");

        List<Song> next = Music.upNext();
        ui.upNext.setText(repeat.equals("one") ? "Repeating this song" : !next.isEmpty() ? "Up next: " + next.get(0).title
                : repeat.equals("all") ? "Starts over at the end of the list" : "The list ends after this song");
        clock.removeCallbacks(tick);
        tick.run();
        if (isResumed()) main().tintBars();
    }

    private void time() {
        if (ui == null || dragging) return;
        ui.seek.setProgress((int) (Music.now() * 1000));
        String now = Text.clock(Music.now());
        if (!now.contentEquals(ui.now.getText())) ui.now.setText(now);
    }

    @Override
    public void onStop() {
        super.onStop();
        clock.removeCallbacks(tick);
    }
}
