package com.moodsonix.app.data.network

import com.moodsonix.app.data.model.ResolvedStream
import com.moodsonix.app.data.model.Track
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONObject
import java.io.IOException
import java.net.URLEncoder
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.TimeUnit

class MoodsonixApiClient(initialBaseUrl: String) {

    @Volatile
    var baseUrl: String = initialBaseUrl.trimEnd('/')
        private set

    val httpClient: OkHttpClient = OkHttpClient.Builder()
        .connectTimeout(12, TimeUnit.SECONDS)
        .readTimeout(20, TimeUnit.SECONDS)
        .writeTimeout(12, TimeUnit.SECONDS)
        .followRedirects(true)
        .build()

    // Short-lived in-memory cache of resolved URLs; never pre-populated up front
    private val resolvedStreamCache = ConcurrentHashMap<String, ResolvedStream>()

    fun updateBaseUrl(newBaseUrl: String) {
        val normalized = newBaseUrl.trim().trimEnd('/')
        if (normalized.startsWith("http://") || normalized.startsWith("https://")) {
            baseUrl = normalized
            resolvedStreamCache.clear()
        }
    }

    fun invalidateStream(videoId: String) {
        resolvedStreamCache.remove(videoId)
    }

    suspend fun searchTracks(query: String, isMood: Boolean = false): SearchResponse =
        withContext(Dispatchers.IO) {
            val trimmed = query.trim()
            if (trimmed.isEmpty()) {
                return@withContext SearchResponse(emptyList(), null)
            }

            val request = if (isMood) {
                val payload = JSONObject().put("mood", trimmed).toString()
                Request.Builder()
                    .url("$baseUrl/api/mood-search")
                    .post(payload.toRequestBody("application/json; charset=utf-8".toMediaType()))
                    .header("Accept", "application/json")
                    .build()
            } else {
                val encoded = URLEncoder.encode(trimmed, "UTF-8")
                Request.Builder()
                    .url("$baseUrl/api/search?q=$encoded")
                    .get()
                    .header("Accept", "application/json")
                    .build()
            }

            httpClient.newCall(request).execute().use { response ->
                val bodyString = response.body?.string().orEmpty()
                if (!response.isSuccessful) {
                    throw IOException("Search failed with HTTP ${response.code}")
                }
                val json = JSONObject(bodyString)
                val resultsArray = json.optJSONArray("results")
                val tracks = buildList {
                    if (resultsArray != null) {
                        for (i in 0 until resultsArray.length()) {
                            val item = resultsArray.optJSONObject(i) ?: continue
                            val id = item.optString("id").trim()
                            if (id.isEmpty()) continue
                            add(
                                Track(
                                    id = id,
                                    title = item.optString("title", "Unknown Title"),
                                    artist = item.optString("artist", "Unknown Artist"),
                                    channel = item.optString("channel", item.optString("artist", "YouTube")),
                                    album = item.optString("album").takeIf { it.isNotBlank() && it != "null" },
                                    thumbnail = item.optString(
                                        "thumbnail",
                                        "https://i.ytimg.com/vi/$id/hqdefault.jpg"
                                    ),
                                    durationSeconds = item.optLong("duration", 0L),
                                    url = item.optString("url", "https://www.youtube.com/watch?v=$id")
                                )
                            )
                        }
                    }
                }
                val generatedQuery = json.optString("generatedQuery").takeIf { it.isNotBlank() }
                SearchResponse(tracks = tracks, generatedQuery = generatedQuery)
            }
        }

    /**
     * Called synchronously on Media3's loader background thread by ResolvingDataSource.
     */
    fun resolveStreamSync(videoId: String): ResolvedStream {
        val now = System.currentTimeMillis()
        val cached = resolvedStreamCache[videoId]
        if (cached != null && cached.expiresAt > now + EXPIRY_SAFETY_BUFFER_MS) {
            return cached
        }

        val encodedId = URLEncoder.encode(videoId, "UTF-8")
        val request = Request.Builder()
            .url("$baseUrl/api/stream/$encodedId")
            .get()
            .header("Accept", "application/json")
            .build()

        httpClient.newCall(request).execute().use { response ->
            val bodyString = response.body?.string().orEmpty()
            if (!response.isSuccessful) {
                throw IOException("Stream endpoint returned HTTP ${response.code} for $videoId")
            }
            val json = JSONObject(bodyString)
            val audioUrl = json.optString("audioUrl").trim()
            if (audioUrl.isEmpty()) {
                throw IOException("Missing audioUrl in /api/stream response for $videoId")
            }
            val resolved = ResolvedStream(
                videoId = videoId,
                audioUrl = audioUrl,
                mimeType = json.optString("mimeType", "audio/mp4"),
                bitrate = json.optInt("bitrate", 128000),
                expiresAt = json.optLong("expiresAt", now + 4 * 60 * 60 * 1000L)
            )
            resolvedStreamCache[videoId] = resolved
            return resolved
        }
    }

    data class SearchResponse(
        val tracks: List<Track>,
        val generatedQuery: String?
    )

    companion object {
        private const val EXPIRY_SAFETY_BUFFER_MS = 120_000L
    }
}
