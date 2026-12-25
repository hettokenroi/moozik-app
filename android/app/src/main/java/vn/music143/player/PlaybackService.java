package vn.music143.player;

import android.app.PendingIntent;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;

import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import androidx.annotation.OptIn;
import androidx.media3.common.AudioAttributes;
import androidx.media3.common.C;
import androidx.media3.common.MediaItem;
import androidx.media3.common.Player;
import androidx.media3.common.util.BitmapLoader;
import androidx.media3.common.util.UnstableApi;
import androidx.media3.datasource.DefaultDataSource;
import androidx.media3.datasource.ResolvingDataSource;
import androidx.media3.exoplayer.ExoPlayer;
import androidx.media3.exoplayer.source.DefaultMediaSourceFactory;
import androidx.media3.session.DefaultMediaNotificationProvider;
import androidx.media3.session.MediaSession;
import androidx.media3.session.MediaSessionService;

import com.google.common.util.concurrent.Futures;
import com.google.common.util.concurrent.ListenableFuture;

import java.util.ArrayList;
import java.util.List;

import vn.music143.R;
import vn.music143.art.Art;
import vn.music143.dao.SongDao;
import vn.music143.data.Store;
import vn.music143.model.Song;
import vn.music143.ui.MainActivity;

/** Plays music in the background: it goes on with the screen locked or another app open, with controls in the notification. */
@OptIn(markerClass = UnstableApi.class)
public class PlaybackService extends MediaSessionService {
    /** A play only counts after 10 seconds of listening. */
    private static final int COUNT_AFTER = 10;

    private final Handler clock = new Handler(Looper.getMainLooper());
    private ExoPlayer player;
    private MediaSession session;
    private int heard;

    private final Runnable tick = new Runnable() {
        @Override
        public void run() {
            Song s = current();
            if (++heard == COUNT_AFTER && s != null) SongDao.countPlay(s);
            clock.postDelayed(this, 1000);
        }
    };

    @Override
    public void onCreate() {
        super.onCreate();
        ResolvingDataSource.Factory files = new ResolvingDataSource.Factory(new DefaultDataSource.Factory(this),
                spec -> "song".equals(spec.uri.getScheme()) ? spec.withUri(SongDao.locate(spec.uri.getSchemeSpecificPart())) : spec);
        player = new ExoPlayer.Builder(this)
                .setMediaSourceFactory(new DefaultMediaSourceFactory(files))
                .setAudioAttributes(new AudioAttributes.Builder().setUsage(C.USAGE_MEDIA).setContentType(C.AUDIO_CONTENT_TYPE_MUSIC).build(), true)
                .setHandleAudioBecomingNoisy(true)
                .setWakeMode(C.WAKE_MODE_NETWORK)
                .build();
        player.addListener(new Watcher());
        DefaultMediaNotificationProvider notice = new DefaultMediaNotificationProvider.Builder(this).build();
        notice.setSmallIcon(R.drawable.ic_note);
        setMediaNotificationProvider(notice);
        Intent open = new Intent(this, MainActivity.class).putExtra(MainActivity.OPEN_PLAYER, true).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP);
        session = new MediaSession.Builder(this, player)
                .setSessionActivity(PendingIntent.getActivity(this, 0, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT))
                .setBitmapLoader(new Covers())
                .setCallback(new MediaSession.Callback() {
                    @NonNull
                    @Override
                    public ListenableFuture<List<MediaItem>> onAddMediaItems(@NonNull MediaSession s, @NonNull MediaSession.ControllerInfo c, @NonNull List<MediaItem> items) {
                        // The screens only send the song id. The file address is filled in here.
                        List<MediaItem> list = new ArrayList<>();
                        for (MediaItem x : items) {
                            Song song = Store.get().find(x.mediaId);
                            if (song != null) list.add(Queue.item(song));
                        }
                        return Futures.immediateFuture(list);
                    }
                })
                .build();
    }

    @Nullable
    @Override
    public MediaSession onGetSession(@NonNull MediaSession.ControllerInfo c) {
        return session;
    }

    @Nullable
    private Song current() {
        MediaItem item = player.getCurrentMediaItem();
        return item == null ? null : Store.get().find(item.mediaId);
    }

    @Override
    public void onTaskRemoved(@Nullable Intent root) {
        // Swiping the app away while paused closes it for good. While playing, the music goes on.
        if (!player.getPlayWhenReady() || player.getMediaItemCount() == 0) stopSelf();
        else Queue.remember(player);
    }

    @Override
    public void onDestroy() {
        clock.removeCallbacks(tick);
        session.release();
        player.release();
        super.onDestroy();
    }

    private class Watcher implements Player.Listener {
        @Override
        public void onMediaItemTransition(@Nullable MediaItem item, int reason) {
            if (reason == Player.MEDIA_ITEM_TRANSITION_REASON_PLAYLIST_CHANGED && !player.getPlayWhenReady()) return;
            heard = 0;
            if (item == null || !player.getPlayWhenReady()) return;
            SongDao.saveRecent(item.mediaId);
            Queue.remember(player);
        }

        @Override
        public void onIsPlayingChanged(boolean playing) {
            clock.removeCallbacks(tick);
            if (playing) {
                clock.postDelayed(tick, 1000);
                Song s = current();
                if (s != null) SongDao.saveRecent(s.id);
            } else if (player.getPlaybackState() == Player.STATE_READY) {
                Queue.remember(player);
            }
        }

        @Override
        public void onPlaybackStateChanged(int state) {
            if (state != Player.STATE_ENDED || player.getMediaItemCount() == 0) return;
            // End of the list: go back to the first song and stop, so the next press plays the whole list again.
            player.pause();
            player.seekTo(0, 0);
            Queue.remember(player);
        }
    }

    /** Draws the cover for the notification and the lock screen. */
    private static class Covers implements BitmapLoader {
        @Override
        public boolean supportsMimeType(@NonNull String type) {
            return true;
        }

        @NonNull
        @Override
        public ListenableFuture<Bitmap> decodeBitmap(@NonNull byte[] data) {
            return Futures.immediateFuture(BitmapFactory.decodeByteArray(data, 0, data.length));
        }

        @NonNull
        @Override
        public ListenableFuture<Bitmap> loadBitmap(@NonNull Uri uri) {
            Song s = Store.get().find(uri.getSchemeSpecificPart());
            return s == null ? Futures.immediateFailedFuture(new IllegalArgumentException("No song at " + uri)) : Futures.immediateFuture(Art.cover(s, 512));
        }
    }
}
