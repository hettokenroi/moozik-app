package vn.music143.player;

import android.content.ComponentName;
import android.content.Context;

import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import androidx.core.content.ContextCompat;
import androidx.lifecycle.LiveData;
import androidx.lifecycle.MutableLiveData;
import androidx.media3.common.MediaItem;
import androidx.media3.common.PlaybackException;
import androidx.media3.common.Player;
import androidx.media3.session.MediaController;
import androidx.media3.session.SessionToken;

import com.google.common.util.concurrent.ListenableFuture;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.concurrent.CancellationException;
import java.util.concurrent.ExecutionException;

import vn.music143.App;
import vn.music143.dao.SongDao;
import vn.music143.dao.UserDao;
import vn.music143.data.Store;
import vn.music143.model.Last;
import vn.music143.model.Place;
import vn.music143.model.Song;

/** Controls the music from the screens: play, pause, change song, shuffle, repeat, queue. */
public final class Music {
    private Music() {}

    private static final MutableLiveData<Integer> live = new MutableLiveData<>(0);
    private static ListenableFuture<MediaController> connecting;
    private static MediaController player;
    private static String restoredFor;
    private static boolean shuffle;
    private static String repeat = "off";

    /** Reports whenever the current song, the queue or the playback state changes. */
    public static LiveData<Integer> live() {
        return live;
    }

    private static void changed() {
        live.setValue(live.getValue() + 1);
    }

    /* ---------- Connecting to the playback service ---------- */

    public static void connect(Context c) {
        if (connecting != null) return;
        ListenableFuture<MediaController> f = new MediaController.Builder(c, new SessionToken(c, new ComponentName(c, PlaybackService.class))).buildAsync();
        connecting = f;
        f.addListener(() -> {
            if (connecting != f) return;
            try {
                player = f.get();
            } catch (ExecutionException | InterruptedException | CancellationException e) {
                connecting = null;
                App.say("Couldn't open the player. Reopen the app and try again.");
                return;
            }
            player.addListener(new Player.Listener() {
                @Override
                public void onEvents(@NonNull Player p, @NonNull Player.Events e) {
                    changed();
                }

                @Override
                public void onPlayerError(@NonNull PlaybackException e) {
                    Song s = song();
                    App.say(s == null ? "Couldn't play this song." : "Couldn't play \"" + s.title + "\". Check your connection and press play again.");
                }
            });
            // The service may have just been closed and reopened, so the queue has to be built again.
            restoredFor = null;
            restore();
            changed();
        }, ContextCompat.getMainExecutor(c));
    }

    /** Leaving the app with music on: save the position, in case the phone closes the app or listening goes on elsewhere. */
    public static void disconnect() {
        if (player != null && player.isPlaying()) Queue.remember(player);
        if (connecting != null) MediaController.releaseFuture(connecting);
        connecting = null;
        player = null;
    }

    /** Reopens the last song at the spot where it stopped. */
    public static void restore() {
        Store s = Store.get();
        if (player == null || !s.ready() || Store.user() == null || Store.user().getUid().equals(restoredFor)) return;
        restoredFor = Store.user().getUid();
        shuffle = s.shuffle;
        repeat = s.repeat == null ? "off" : s.repeat;
        applyRepeat();
        Last last = s.last;
        Song song = last == null ? null : s.find(last.id);
        if (player.getMediaItemCount() > 0 || song == null || !s.canPlay(song)) return;
        List<String> base = playable(last.list);
        if (!base.contains(song.id)) base = playable(ids(s.allSongs()));
        List<String> order = shuffle ? startWith(song.id, base) : base;
        Queue.base = base;
        Queue.from = last.from;
        player.setMediaItems(items(order), order.indexOf(song.id), (long) (last.resumeAt(song) * 1000));
        player.prepare();
    }

    /** Logging out: remember the spot, then stop the music. */
    public static void leave() {
        if (player != null) {
            if (player.isPlaying()) Queue.remember(player);
            player.stop();
            player.clearMediaItems();
        }
        restoredFor = null;
        Queue.base = Collections.emptyList();
        Queue.from = null;
    }

    /* ---------- What is playing ---------- */

    @Nullable
    public static Song song() {
        MediaItem item = player == null ? null : player.getCurrentMediaItem();
        return item == null ? null : Store.get().find(item.mediaId);
    }

    public static boolean playing() {
        return player != null && player.getPlayWhenReady() && player.getPlaybackState() != Player.STATE_IDLE && player.getPlaybackState() != Player.STATE_ENDED;
    }

    public static double now() {
        return player == null ? 0 : player.getCurrentPosition() / 1000.0;
    }

    @Nullable
    public static Place from() {
        return song() == null ? null : Queue.from;
    }

    public static boolean isFrom(String to) {
        return from() != null && from().to.equals(to);
    }

    public static boolean shuffle() {
        return shuffle;
    }

    public static String repeat() {
        return repeat;
    }

    /** The songs that come after the current one. */
    public static List<Song> upNext() {
        List<Song> list = new ArrayList<>();
        if (player != null) for (int i = player.getCurrentMediaItemIndex() + 1; i < player.getMediaItemCount(); i++) {
            Song s = Store.get().find(player.getMediaItemAt(i).mediaId);
            if (s != null) list.add(s);
        }
        return list;
    }

    /* ---------- Playing ---------- */

    private static List<String> ids(List<Song> songs) {
        List<String> list = new ArrayList<>();
        for (Song s : songs) list.add(s.id);
        return list;
    }

    /** Drops songs whose files are only on another device, so the music doesn't stop halfway. */
    private static List<String> playable(List<String> ids) {
        List<String> list = new ArrayList<>();
        for (Song s : Store.get().pick(ids)) if (Store.get().canPlay(s)) list.add(s.id);
        return list;
    }

    private static List<MediaItem> items(List<String> ids) {
        List<MediaItem> list = new ArrayList<>();
        for (Song s : Store.get().pick(ids)) list.add(Queue.item(s));
        return list;
    }

    private static List<String> startWith(String id, List<String> ids) {
        List<String> list = new ArrayList<>(ids);
        list.remove(id);
        Collections.shuffle(list);
        list.add(0, id);
        return list;
    }

    /** Plays a list, starting from {@code start} if given. */
    public static void play(List<Song> songs, @Nullable Song start, Place from) {
        if (player == null || songs.isEmpty()) return;
        if (start != null && !Store.get().canPlay(start)) {
            App.say("\"" + start.title + "\" is only on the device that added it.");
            return;
        }
        List<String> ids = playable(ids(songs));
        if (ids.isEmpty()) {
            App.say("These songs are only on the device that added them.");
            return;
        }
        Song cur = song();
        if (cur != null && isFrom(from.to) && ids.contains(cur.id) && (start == null || start.id.equals(cur.id))) {
            // This very list is already on: carry on from the same spot, and bring back songs missing from the queue.
            if (!playing() && !Queue.ids(player).containsAll(ids)) {
                Queue.base = ids;
                arrange(shuffle ? startWith(cur.id, ids) : ids);
            }
            toggle();
            return;
        }
        String first = start != null ? start.id : ids.get(shuffle ? (int) (Math.random() * ids.size()) : 0);
        List<String> order = shuffle ? startWith(first, ids) : ids;
        Queue.base = ids;
        Queue.from = from;
        player.setMediaItems(items(order), order.indexOf(first), 0);
        player.prepare();
        player.play();
        SongDao.savePlace(from);
    }

    /** Rebuilds the queue around the current song without interrupting it. */
    private static void arrange(List<String> order) {
        Song cur = song();
        if (cur == null) return;
        int at = order.indexOf(cur.id);
        int i = player.getCurrentMediaItemIndex();
        player.removeMediaItems(i + 1, player.getMediaItemCount());
        player.removeMediaItems(0, i);
        player.addMediaItems(0, items(order.subList(0, at)));
        player.addMediaItems(at + 1, items(order.subList(at + 1, order.size())));
    }

    public static void toggle() {
        if (player == null || player.getMediaItemCount() == 0) return;
        if (playing()) {
            player.pause();
            return;
        }
        // After a network error the player has to load the file again.
        if (player.getPlaybackState() == Player.STATE_IDLE) player.prepare();
        player.play();
    }

    private static void go(int index) {
        player.seekTo(index, 0);
        if (player.getPlaybackState() == Player.STATE_IDLE) player.prepare();
        player.play();
    }

    public static void next() {
        if (player == null || player.getMediaItemCount() == 0) return;
        go((player.getCurrentMediaItemIndex() + 1) % player.getMediaItemCount());
    }

    public static void previous() {
        if (player == null || player.getMediaItemCount() == 0) return;
        int i = player.getCurrentMediaItemIndex() - 1;
        if (now() > 3 || (i < 0 && repeat.equals("off"))) player.seekTo(0);
        else go(i < 0 ? player.getMediaItemCount() - 1 : i);
    }

    /** Jumps to song number {@code n} under Up next. */
    public static void jump(int n) {
        if (player != null) go(player.getCurrentMediaItemIndex() + 1 + n);
    }

    public static void seek(double seconds) {
        if (player != null) player.seekTo((long) (seconds * 1000));
    }

    public static void toggleShuffle() {
        shuffle = !shuffle;
        Song cur = song();
        if (cur != null && Queue.base.contains(cur.id)) arrange(shuffle ? startWith(cur.id, Queue.base) : Queue.base);
        UserDao.setMode(shuffle, repeat);
        changed();
    }

    public static void cycleRepeat() {
        repeat = repeat.equals("off") ? "all" : repeat.equals("all") ? "one" : "off";
        applyRepeat();
        UserDao.setMode(shuffle, repeat);
        changed();
    }

    private static void applyRepeat() {
        if (player != null) player.setRepeatMode(repeat.equals("all") ? Player.REPEAT_MODE_ALL : repeat.equals("one") ? Player.REPEAT_MODE_ONE : Player.REPEAT_MODE_OFF);
    }

    public static void playNext(Song s) {
        Song cur = song();
        if (cur == null || cur.id.equals(s.id)) return;
        if (!Store.get().canPlay(s)) {
            App.say("\"" + s.title + "\" is only on the device that added it.");
            return;
        }
        int old = Queue.ids(player).indexOf(s.id);
        if (old >= 0) player.removeMediaItem(old);
        int at = player.getCurrentMediaItemIndex() + 1;
        player.addMediaItem(at, Queue.item(s));
        List<String> base = new ArrayList<>(Queue.base);
        base.remove(s.id);
        base.add(base.indexOf(cur.id) + 1, s.id);
        Queue.base = base;
        Queue.remember(player);
        App.say("This song will play next.");
    }

    /** Takes a song out of the queue, for example when its file has just been deleted. */
    public static void drop(Song s) {
        if (player == null) return;
        int i = Queue.ids(player).indexOf(s.id);
        if (i < 0) return;
        player.removeMediaItem(i);
        List<String> base = new ArrayList<>(Queue.base);
        base.remove(s.id);
        Queue.base = base;
        Queue.remember(player);
    }
}
