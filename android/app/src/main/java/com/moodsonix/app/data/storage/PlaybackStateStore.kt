package com.moodsonix.app.data.storage

import android.content.Context
import androidx.datastore.core.DataStore
import androidx.datastore.preferences.core.Preferences
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.intPreferencesKey
import androidx.datastore.preferences.core.longPreferencesKey
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import com.moodsonix.app.data.model.Track
import kotlinx.coroutines.flow.first
import org.json.JSONArray
import org.json.JSONObject

private val Context.playbackDataStore: DataStore<Preferences> by preferencesDataStore(
    name = "moodsonix_playback_state"
)

data class PersistedPlaybackState(
    val queue: List<Track>,
    val currentIndex: Int,
    val positionMs: Long
)

class PlaybackStateStore(private val context: Context) {

    suspend fun saveState(queue: List<Track>, currentIndex: Int, positionMs: Long) {
        if (queue.isEmpty()) return
        val safeIndex = currentIndex.coerceIn(0, queue.lastIndex)
        val safePosition = positionMs.coerceAtLeast(0L)

        val jsonArray = JSONArray()
        for (track in queue) {
            jsonArray.put(
                JSONObject().apply {
                    put("id", track.id)
                    put("title", track.title)
                    put("artist", track.artist)
                    put("channel", track.channel)
                    put("album", track.album ?: JSONObject.NULL)
                    put("thumbnail", track.thumbnail)
                    put("durationSeconds", track.durationSeconds)
                    put("url", track.url)
                }
            )
        }

        context.playbackDataStore.edit { prefs ->
            prefs[KEY_QUEUE_JSON] = jsonArray.toString()
            prefs[KEY_CURRENT_INDEX] = safeIndex
            prefs[KEY_POSITION_MS] = safePosition
        }
    }

    suspend fun loadState(): PersistedPlaybackState? {
        val prefs = context.playbackDataStore.data.first()
        val rawQueue = prefs[KEY_QUEUE_JSON] ?: return null
        val parsed = runCatching {
            val array = JSONArray(rawQueue)
            buildList {
                for (i in 0 until array.length()) {
                    val obj = array.optJSONObject(i) ?: continue
                    val id = obj.optString("id").trim()
                    if (id.isEmpty()) continue
                    add(
                        Track(
                            id = id,
                            title = obj.optString("title", "Unknown Track"),
                            artist = obj.optString("artist", "Unknown Artist"),
                            channel = obj.optString("channel", "YouTube"),
                            album = obj.optString("album").takeIf { it.isNotBlank() && it != "null" },
                            thumbnail = obj.optString(
                                "thumbnail",
                                "https://i.ytimg.com/vi/$id/hqdefault.jpg"
                            ),
                            durationSeconds = obj.optLong("durationSeconds", 0L),
                            url = obj.optString("url", "https://www.youtube.com/watch?v=$id")
                        )
                    )
                }
            }
        }.getOrNull() ?: return null

        if (parsed.isEmpty()) return null
        val index = (prefs[KEY_CURRENT_INDEX] ?: 0).coerceIn(0, parsed.lastIndex)
        val position = (prefs[KEY_POSITION_MS] ?: 0L).coerceAtLeast(0L)
        return PersistedPlaybackState(
            queue = parsed,
            currentIndex = index,
            positionMs = position
        )
    }

    suspend fun saveApiBaseUrl(url: String) {
        context.playbackDataStore.edit { prefs ->
            prefs[KEY_API_BASE_URL] = url.trim().trimEnd('/')
        }
    }

    suspend fun loadApiBaseUrl(): String? {
        val prefs = context.playbackDataStore.data.first()
        return prefs[KEY_API_BASE_URL]?.takeIf { it.isNotBlank() }
    }

    companion object {
        private val KEY_QUEUE_JSON = stringPreferencesKey("queue_json")
        private val KEY_CURRENT_INDEX = intPreferencesKey("current_index")
        private val KEY_POSITION_MS = longPreferencesKey("position_ms")
        private val KEY_API_BASE_URL = stringPreferencesKey("api_base_url")
    }
}
