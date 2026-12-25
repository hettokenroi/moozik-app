package vn.music143.dao;

import android.media.MediaCodec;
import android.media.MediaExtractor;
import android.media.MediaFormat;

import java.io.File;
import java.io.IOException;
import java.nio.ByteOrder;
import java.nio.ShortBuffer;

import vn.music143.model.Song;

/** Measures how long a music file is and how loud it gets, for drawing its cover and disc. */
final class Analyser {
    private Analyser() {}

    private static final int BARS = 160;

    static void measure(File file, Song song) throws IOException {
        MediaExtractor in = new MediaExtractor();
        MediaCodec codec = null;
        try {
            in.setDataSource(file.getPath());
            MediaFormat format = null;
            for (int i = 0; i < in.getTrackCount() && format == null; i++) {
                String mime = in.getTrackFormat(i).getString(MediaFormat.KEY_MIME);
                if (mime == null || !mime.startsWith("audio/")) continue;
                format = in.getTrackFormat(i);
                in.selectTrack(i);
            }
            if (format == null || !format.containsKey(MediaFormat.KEY_DURATION)) throw new IOException("Not a music file");
            long total = format.getLong(MediaFormat.KEY_DURATION);
            if (total <= 0) throw new IOException("The music file is empty");

            codec = MediaCodec.createDecoderByType(format.getString(MediaFormat.KEY_MIME));
            codec.configure(format, null, null, 0);
            codec.start();
            double[] sum = new double[BARS];
            long[] n = new long[BARS];
            MediaCodec.BufferInfo info = new MediaCodec.BufferInfo();
            boolean sent = false;
            boolean ended = false;
            while (!ended) {
                // Fill the decoder before reading results, which is much faster than going one packet at a time.
                for (int i; !sent && (i = codec.dequeueInputBuffer(0)) >= 0; ) {
                    int size = in.readSampleData(codec.getInputBuffer(i), 0);
                    sent = size < 0;
                    codec.queueInputBuffer(i, 0, Math.max(0, size), sent ? 0 : in.getSampleTime(), sent ? MediaCodec.BUFFER_FLAG_END_OF_STREAM : 0);
                    if (!sent) in.advance();
                }
                for (int o, wait = 5000; !ended && (o = codec.dequeueOutputBuffer(info, wait)) != MediaCodec.INFO_TRY_AGAIN_LATER; wait = 0) {
                    if (o < 0) continue;
                    ShortBuffer pcm = codec.getOutputBuffer(o).order(ByteOrder.nativeOrder()).asShortBuffer();
                    int bar = (int) Math.max(0, Math.min(BARS - 1, info.presentationTimeUs * BARS / total));
                    for (int k = 0; k < pcm.remaining(); k += 7) {
                        double v = pcm.get(k) / 32768.0;
                        sum[bar] += v * v;
                        n[bar]++;
                    }
                    codec.releaseOutputBuffer(o, false);
                    ended = (info.flags & MediaCodec.BUFFER_FLAG_END_OF_STREAM) != 0;
                }
            }
            float[] peaks = new float[BARS];
            float top = 0;
            for (int i = 0; i < BARS; i++) {
                peaks[i] = (float) Math.sqrt(sum[i] / Math.max(1, n[i]));
                top = Math.max(top, peaks[i]);
            }
            for (int i = 0; i < BARS; i++) peaks[i] = top == 0 ? 0 : Math.round(peaks[i] / top * 1000) / 1000f;
            song.duration = total / 1e6;
            song.peaks = peaks;
        } finally {
            if (codec != null) codec.release();
            in.release();
        }
    }
}
