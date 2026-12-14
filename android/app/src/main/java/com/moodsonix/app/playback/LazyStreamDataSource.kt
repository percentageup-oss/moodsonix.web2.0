package com.moodsonix.app.playback

import android.net.Uri
import androidx.annotation.OptIn
import androidx.media3.common.util.UnstableApi
import androidx.media3.datasource.DataSource
import androidx.media3.datasource.DataSpec
import androidx.media3.datasource.ResolvingDataSource
import androidx.media3.datasource.okhttp.OkHttpDataSource
import com.moodsonix.app.data.model.Track
import com.moodsonix.app.data.network.MoodsonixApiClient
import java.io.IOException

@OptIn(UnstableApi::class)
object LazyStreamDataSourceFactory {

    fun create(apiClient: MoodsonixApiClient): DataSource.Factory {
        val upstreamFactory = OkHttpDataSource.Factory(apiClient.httpClient)
            .setUserAgent("MoodsonixAndroid/2.0 (Media3)")

        val resolver = ResolvingDataSource.Resolver { dataSpec: DataSpec ->
            val uri = dataSpec.uri
            if (uri.scheme == Track.STREAM_URI_SCHEME && uri.host == Track.STREAM_URI_HOST) {
                val videoId = uri.lastPathSegment?.trim().orEmpty()
                if (videoId.isEmpty()) {
                    throw IOException("Missing videoId in lazy stream URI: $uri")
                }
                val resolved = apiClient.resolveStreamSync(videoId)
                dataSpec.withUri(Uri.parse(resolved.audioUrl))
            } else {
                dataSpec
            }
        }

        return ResolvingDataSource.Factory(upstreamFactory, resolver)
    }
}
