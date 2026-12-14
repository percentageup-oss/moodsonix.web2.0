package com.moodsonix.app.ui

import android.app.Application
import android.content.ComponentName
import android.os.Bundle
import android.os.SystemClock
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import androidx.media3.common.MediaItem
import androidx.media3.common.Player
import androidx.media3.session.MediaController
import androidx.media3.session.SessionCommand
import androidx.media3.session.SessionToken
import com.google.common.util.concurrent.ListenableFuture
import com.google.common.util.concurrent.MoreExecutors
import com.moodsonix.app.MoodsonixApplication
import com.moodsonix.app.data.model.Track
import com.moodsonix.app.playback.PlaybackContract
import com.moodsonix.app.playback.PlaybackService
import com.moodsonix.app.playback.SleepTimerState
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import java.io.IOException

data class PlayerUiState(
    val isOnline: Boolean = true,
    val apiBaseUrl: String = "",
    val searchQuery: String = "",
    val isMoodMode: Boolean = false,
    val generatedMoodQuery: String? = null,
    val isSearching: Boolean = false,
    val searchError: String? = null,
    val searchResults: List<Track> = emptyList(),
    val currentTrack: Track? = null,
    val queue: List<Track> = emptyList(),
    val isPlaying: Boolean = false,
    val isBuffering: Boolean = false,
    val waitingForNetwork: Boolean = false,
    val playerError: String? = null,
    val positionMs: Long = 0L,
    val durationMs: Long = 0L,
    val hasNext: Boolean = false,
    val hasPrevious: Boolean = false,
    val sleepTimer: SleepTimerState = SleepTimerState(),
    val sleepRemainingSeconds: Long = 0L
)

class PlaybackViewModel(application: Application) : AndroidViewModel(application) {

    private val app = application as MoodsonixApplication

    private val _uiState = MutableStateFlow(
        PlayerUiState(
            isOnline = app.networkMonitor.isOnline.value,
            apiBaseUrl = app.apiClient.baseUrl
        )
    )
    val uiState: StateFlow<PlayerUiState> = _uiState.asStateFlow()

    private var controllerFuture: ListenableFuture<MediaController>? = null
    private var mediaController: MediaController? = null

    init {
        connectToPlaybackService()
        observeConnectivity()
        startUiTicker()
    }

    private fun connectToPlaybackService() {
        val token = SessionToken(app, ComponentName(app, PlaybackService::class.java))
        val future = MediaController.Builder(app, token)
            .setListener(controllerListener)
            .buildAsync()
        controllerFuture = future

        future.addListener(
            {
                runCatching { future.get() }.onSuccess { controller ->
                    mediaController = controller
                    controller.addListener(playerListener)
                    syncFromController(controller)
                    applyExtras(controller.sessionExtras)
                }
            },
            MoreExecutors.directExecutor()
        )
    }

    private fun observeConnectivity() {
        viewModelScope.launch {
            app.networkMonitor.isOnline.collect { online ->
                _uiState.update { it.copy(isOnline = online) }
            }
        }
    }

    private fun startUiTicker() {
        viewModelScope.launch {
            while (isActive) {
                val controller = mediaController
                val timer = _uiState.value.sleepTimer
                val remainingSec = if (timer.mode == PlaybackContract.SLEEP_MODE_TIMED && timer.endElapsedRealtimeMs > 0L) {
                    ((timer.endElapsedRealtimeMs - SystemClock.elapsedRealtime()).coerceAtLeast(0L) + 999L) / 1000L
                } else {
                    0L
                }

                if (controller != null) {
                    _uiState.update {
                        it.copy(
                            positionMs = controller.currentPosition.coerceAtLeast(0L),
                            durationMs = controller.duration.takeIf { d -> d > 0L }
                                ?: ((it.currentTrack?.durationSeconds ?: 0L) * 1000L),
                            sleepRemainingSeconds = remainingSec
                        )
                    }
                } else {
                    _uiState.update { it.copy(sleepRemainingSeconds = remainingSec) }
                }
                delay(400L)
            }
        }
    }

    private val controllerListener = object : MediaController.Listener {
        override fun onExtrasChanged(controller: MediaController, extras: Bundle) {
            applyExtras(extras)
        }
    }

    private val playerListener = object : Player.Listener {
        override fun onEvents(player: Player, events: Player.Events) {
            mediaController?.let { syncFromController(it) }
        }
    }

    private fun syncFromController(controller: MediaController) {
        val track = controller.currentMediaItem?.let { Track.fromMediaItem(it) }
        val queue = buildList {
            for (i in 0 until controller.mediaItemCount) {
                Track.fromMediaItem(controller.getMediaItemAt(i))?.let { add(it) }
            }
        }
        val playbackState = controller.playbackState
        val isBuffering = playbackState == Player.STATE_BUFFERING

        _uiState.update {
            it.copy(
                currentTrack = track,
                queue = queue,
                isPlaying = controller.isPlaying,
                isBuffering = isBuffering,
                positionMs = controller.currentPosition.coerceAtLeast(0L),
                durationMs = controller.duration.takeIf { d -> d > 0L }
                    ?: ((track?.durationSeconds ?: 0L) * 1000L),
                hasNext = controller.hasNextMediaItem(),
                hasPrevious = controller.hasPreviousMediaItem()
            )
        }
    }

    private fun applyExtras(extras: Bundle) {
        val mode = extras.getString(PlaybackContract.EXTRA_SLEEP_MODE, PlaybackContract.SLEEP_MODE_OFF)
        val endElapsedMs = extras.getLong(PlaybackContract.EXTRA_SLEEP_END_ELAPSED_MS, 0L)
        val isFading = extras.getBoolean(PlaybackContract.EXTRA_SLEEP_FADING, false)
        val waitingForNetwork = extras.getBoolean(PlaybackContract.EXTRA_WAITING_FOR_NETWORK, false)
        val errorMsg = extras.getString(PlaybackContract.EXTRA_PLAYER_ERROR)

        val remainingSec = if (mode == PlaybackContract.SLEEP_MODE_TIMED && endElapsedMs > 0L) {
            ((endElapsedMs - SystemClock.elapsedRealtime()).coerceAtLeast(0L) + 999L) / 1000L
        } else {
            0L
        }

        _uiState.update {
            it.copy(
                sleepTimer = SleepTimerState(mode, endElapsedMs, isFading),
                sleepRemainingSeconds = remainingSec,
                waitingForNetwork = waitingForNetwork,
                playerError = errorMsg
            )
        }
    }

    fun updateSearchQuery(query: String) {
        _uiState.update { it.copy(searchQuery = query) }
    }

    fun toggleMoodMode() {
        _uiState.update { it.copy(isMoodMode = !it.isMoodMode) }
    }

    fun search(queryOverride: String? = null) {
        val query = (queryOverride ?: _uiState.value.searchQuery).trim()
        if (query.isEmpty()) return

        _uiState.update {
            it.copy(
                searchQuery = query,
                generatedMoodQuery = null
            )
        }

        if (!app.networkMonitor.checkCurrentConnectivity()) {
            _uiState.update {
                it.copy(
                    isOnline = false,
                    isSearching = false,
                    searchResults = emptyList(),
                    searchError = "No internet connection"
                )
            }
            return
        }

        viewModelScope.launch {
            _uiState.update { it.copy(isSearching = true, searchError = null) }
            try {
                val res = app.apiClient.searchTracks(query, _uiState.value.isMoodMode)
                _uiState.update {
                    it.copy(
                        isSearching = false,
                        searchResults = res.tracks,
                        generatedMoodQuery = res.generatedQuery,
                        searchError = null
                    )
                }
            } catch (err: IOException) {
                val offline = !app.networkMonitor.checkCurrentConnectivity()
                _uiState.update {
                    it.copy(
                        isSearching = false,
                        searchResults = emptyList(),
                        searchError = if (offline) "No internet connection" else (err.message ?: "Network error")
                    )
                }
            } catch (err: Exception) {
                _uiState.update {
                    it.copy(
                        isSearching = false,
                        searchResults = emptyList(),
                        searchError = err.message ?: "Search failed"
                    )
                }
            }
        }
    }

    fun playFromResults(index: Int) {
        val list = _uiState.value.searchResults
        if (index !in list.indices) return
        playQueue(list, index)
    }

    fun playQueue(tracks: List<Track>, startIndex: Int) {
        val controller = mediaController ?: return
        val mediaItems: List<MediaItem> = tracks.map { it.toMediaItem() }
        controller.setMediaItems(mediaItems, startIndex, 0L)
        controller.prepare()
        controller.play()
    }

    fun togglePlayPause() {
        val controller = mediaController ?: return
        if (controller.isPlaying) {
            controller.pause()
        } else {
            if (controller.playbackState == Player.STATE_IDLE) {
                controller.prepare()
            }
            controller.play()
        }
    }

    fun seekTo(positionMs: Long) {
        mediaController?.seekTo(positionMs)
    }

    fun nextTrack() {
        mediaController?.seekToNextMediaItem()
    }

    fun previousTrack() {
        val controller = mediaController ?: return
        if (controller.currentPosition > 4000L) {
            controller.seekTo(0L)
        } else {
            controller.seekToPreviousMediaItem()
        }
    }

    fun retryPlayback() {
        val controller = mediaController ?: return
        controller.prepare()
        controller.play()
    }

    fun startSleepTimer(minutes: Int) {
        val args = Bundle().apply {
            putInt(PlaybackContract.ARG_DURATION_MINUTES, minutes)
        }
        mediaController?.sendCustomCommand(
            SessionCommand(PlaybackContract.COMMAND_SLEEP_TIMER_START, Bundle.EMPTY),
            args
        )
    }

    fun startSleepTimerEndOfTrack() {
        mediaController?.sendCustomCommand(
            SessionCommand(PlaybackContract.COMMAND_SLEEP_TIMER_END_OF_TRACK, Bundle.EMPTY),
            Bundle.EMPTY
        )
    }

    fun cancelSleepTimer() {
        mediaController?.sendCustomCommand(
            SessionCommand(PlaybackContract.COMMAND_SLEEP_TIMER_CANCEL, Bundle.EMPTY),
            Bundle.EMPTY
        )
    }

    fun updateApiBaseUrl(url: String) {
        val normalized = url.trim().trimEnd('/')
        if (normalized.startsWith("http://") || normalized.startsWith("https://")) {
            app.apiClient.updateBaseUrl(normalized)
            _uiState.update { it.copy(apiBaseUrl = normalized) }
            val args = Bundle().apply {
                putString(PlaybackContract.ARG_API_BASE_URL, normalized)
            }
            mediaController?.sendCustomCommand(
                SessionCommand(PlaybackContract.COMMAND_SET_API_BASE_URL, Bundle.EMPTY),
                args
            )
        }
    }

    override fun onCleared() {
        mediaController?.removeListener(playerListener)
        controllerFuture?.let { MediaController.releaseFuture(it) }
        mediaController = null
        super.onCleared()
    }
}
