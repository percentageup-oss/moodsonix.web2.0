package com.moodsonix.app.data.model

import android.net.Uri
import android.os.Bundle
import androidx.media3.common.MediaItem
import androidx.media3.common.MediaMetadata

data class Track(
    val id: String,
    val title: String,
    val artist: String,
    val channel: String = artist,
    val album: String? = null,
    val thumbnail: String,
    val durationSeconds: Long = 0L,
    val url: String = "https://www.youtube.com/watch?v=$id"
) {
    fun toMediaItem(): MediaItem {
        val extras = Bundle().apply {
            putString(EXTRA_CHANNEL, channel)
            putString(EXTRA_THUMBNAIL, thumbnail)
            putLong(EXTRA_DURATION_SECONDS, durationSeconds)
            putString(EXTRA_WATCH_URL, url)
        }

        val metadata = MediaMetadata.Builder()
            .setTitle(title)
            .setArtist(artist)
            .setAlbumTitle(album)
            .setArtworkUri(Uri.parse(thumbnail))
            .setExtras(extras)
            .build()

        return MediaItem.Builder()
            .setMediaId(id)
            .setUri(buildLazyStreamUri(id))
            .setMediaMetadata(metadata)
            .build()
    }

    companion object {
        const val STREAM_URI_SCHEME = "moodsonix"
        const val STREAM_URI_HOST = "stream"

        private const val EXTRA_CHANNEL = "moodsonix_channel"
        private const val EXTRA_THUMBNAIL = "moodsonix_thumbnail"
        private const val EXTRA_DURATION_SECONDS = "moodsonix_duration_seconds"
        private const val EXTRA_WATCH_URL = "moodsonix_watch_url"

        fun buildLazyStreamUri(videoId: String): Uri =
            Uri.Builder()
                .scheme(STREAM_URI_SCHEME)
                .authority(STREAM_URI_HOST)
                .appendPath(videoId)
                .build()

        fun fromMediaItem(item: MediaItem): Track? {
            val id = item.mediaId.takeIf { it.isNotBlank() }
                ?: item.localConfiguration?.uri?.lastPathSegment
                ?: return null
            val meta = item.mediaMetadata
            val extras = meta.extras
            val thumb = extras?.getString(EXTRA_THUMBNAIL)
                ?: meta.artworkUri?.toString()
                ?: "https://i.ytimg.com/vi/$id/hqdefault.jpg"
            val artist = meta.artist?.toString()?.takeIf { it.isNotBlank() } ?: "Unknown Artist"
            return Track(
                id = id,
                title = meta.title?.toString()?.takeIf { it.isNotBlank() } ?: "Unknown Track",
                artist = artist,
                channel = extras?.getString(EXTRA_CHANNEL) ?: artist,
                album = meta.albumTitle?.toString(),
                thumbnail = thumb,
                durationSeconds = extras?.getLong(EXTRA_DURATION_SECONDS) ?: 0L,
                url = extras?.getString(EXTRA_WATCH_URL) ?: "https://www.youtube.com/watch?v=$id"
            )
        }
    }
}

data class ResolvedStream(
    val videoId: String,
    val audioUrl: String,
    val mimeType: String,
    val bitrate: Int,
    val expiresAt: Long
)
