package vn.music143.player;

import androidx.media3.common.MediaItem;
import androidx.media3.common.MediaMetadata;
import androidx.media3.common.Player;

import android.net.Uri;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

import vn.music143.dao.SongDao;
import vn.music143.model.Place;
import vn.music143.model.Song;

/** Danh sách đang phát. Dịch vụ phát nhạc và giao diện cùng dùng, vì chạy chung một tiến trình. */
final class Queue {
    private Queue() {}

    /** Thứ tự gốc, để trở lại khi tắt phát ngẫu nhiên. */
    static List<String> base = Collections.emptyList();
    /** Album, playlist... mà danh sách này được phát từ đó. */
    static Place from;

    static MediaItem item(Song s) {
        MediaMetadata meta = new MediaMetadata.Builder()
                .setTitle(s.title).setArtist(s.artist).setAlbumTitle("Moozik App")
                .setArtworkUri(Uri.parse("cover:" + s.id))
                .setIsPlayable(true).setIsBrowsable(false).setMediaType(MediaMetadata.MEDIA_TYPE_MUSIC)
                .build();
        return new MediaItem.Builder().setMediaId(s.id).setUri("song:" + s.id).setMediaMetadata(meta).build();
    }

    static List<String> ids(Player p) {
        List<String> list = new ArrayList<>();
        for (int i = 0; i < p.getMediaItemCount(); i++) list.add(p.getMediaItemAt(i).mediaId);
        return list;
    }

    /** Lưu chỗ đang nghe để máy khác, hoặc lần mở sau, nghe tiếp được. */
    static void remember(Player p) {
        MediaItem item = p.getCurrentMediaItem();
        if (item != null) SongDao.saveLast(item.mediaId, p.getCurrentPosition() / 1000, base, from);
    }
}
