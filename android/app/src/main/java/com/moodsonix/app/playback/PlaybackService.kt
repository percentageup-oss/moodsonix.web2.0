package com.moodsonix.app.playback

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Intent
import android.os.Build
import android.os.Bundle
import androidx.annotation.OptIn
import androidx.media3.common.AudioAttributes
import androidx.media3.common.C
import androidx.media3.common.MediaItem
import androidx.media3.common.PlaybackException
import androidx.media3.common.Player
import androidx.media3.common.util.UnstableApi
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.exoplayer.source.DefaultMediaSourceFactory
import androidx.media3.session.CommandButton
import androidx.media3.session.DefaultMediaNotificationProvider
import androidx.media3.session.MediaSession
import androidx.media3.session.MediaSessionService
import androidx.media3.session.SessionCommand
import androidx.media3.session.SessionResult
import com.google.common.util.concurrent.Futures
import com.google.common.util.concurrent.ListenableFuture
import com.moodsonix.app.MainActivity
import com.moodsonix.app.MoodsonixApplication
import com.moodsonix.app.R
import com.moodsonix.app.data.model.Track
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.guava.future
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch

@OptIn(UnstableApi::class)
class PlaybackService : MediaSessionService() {

    private val serviceScope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)

    private lateinit var player: ExoPlayer
    private lateinit var mediaSession: MediaSession
    private lateinit var sleepTimerManager: SleepTimerManager

    private val app: MoodsonixApplication
        get() = application as MoodsonixApplication

    private var waitingForNetwork: Boolean = false
    private var lastPlayerErrorMessage: String? = null
    private var networkRecoveryJob: Job? = null
    private var positionCheckpointJob: Job? = null
    private var retriedExpiredUrlForMediaId: String? = null

    override fun onCreate() {
        super.onCreate()

        ensurePlaybackNotificationChannel()

        val notificationProvider = DefaultMediaNotificationProvider.Builder(this)
            .setChannelId(PlaybackContract.CHANNEL_ID)
            .setChannelName(R.string.playback_channel_name)
            .setNotificationId(PlaybackContract.NOTIFICATION_ID)
            .build()
        setMediaNotificationProvider(notificationProvider)

        serviceScope.launch {
            app.playbackStateStore.loadApiBaseUrl()?.let { savedUrl ->
                app.apiClient.updateBaseUrl(savedUrl)
            }
        }

        val audioAttributes = AudioAttributes.Builder()
            .setUsage(C.USAGE_MEDIA)
            .setContentType(C.CONTENT_TYPE_MUSIC)
            .build()

        val resolvingDataSourceFactory = LazyStreamDataSourceFactory.create(app.apiClient)

        player = ExoPlayer.Builder(this)
            .setMediaSourceFactory(DefaultMediaSourceFactory(resolvingDataSourceFactory))
            .setAudioAttributes(audioAttributes, /* handleAudioFocus= */ true)
            .setHandleAudioBecomingNoisy(true)
            .setWakeMode(C.WAKE_MODE_NETWORK)
            .build()

        sleepTimerManager = SleepTimerManager(
            player = player,
            scope = serviceScope,
            onStateChanged = { publishSessionExtras() }
        )

        val sessionActivityIntent = PendingIntent.getActivity(
            this,
            0,
            Intent(this, MainActivity::class.java).apply {
                flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
            },
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        mediaSession = MediaSession.Builder(this, player)
            .setSessionActivity(sessionActivityIntent)
            .setCallback(MoodsonixSessionCallback())
            .build()

        player.addListener(playerListener)
        startPeriodicPositionCheckpoint()
        publishSessionExtras()
    }

    override fun onGetSession(controllerInfo: MediaSession.ControllerInfo): MediaSession? {
        return mediaSession
    }

    /**
     * Keep playback running if playing when swiped from recents; if paused, keep the service
     * and notification alive so tapping Play resumes without opening the Activity.
     */
    override fun onTaskRemoved(rootIntent: Intent?) {
        persistCurrentQueueState()
        // Intentionally do NOT call stopSelf() so playback and the media notification survive.
    }

    override fun onDestroy() {
        persistCurrentQueueState()
        networkRecoveryJob?.cancel()
        positionCheckpointJob?.cancel()
        sleepTimerManager.cancel()
        mediaSession.release()
        player.removeListener(playerListener)
        player.release()
        serviceScope.cancel()
        super.onDestroy()
    }

    private val playerListener = object : Player.Listener {
        override fun onPlaybackStateChanged(playbackState: Int) {
            if (playbackState == Player.STATE_READY) {
                waitingForNetwork = false
                lastPlayerErrorMessage = null
                retriedExpiredUrlForMediaId = null
                publishSessionExtras()
            } else if (playbackState == Player.STATE_ENDED) {
                sleepTimerManager.onTrackTransitionOrEnd(
                    newMediaId = player.currentMediaItem?.mediaId,
                    playbackEnded = true
                )
            }
            persistCurrentQueueState()
        }

        override fun onIsPlayingChanged(isPlaying: Boolean) {
            if (isPlaying) {
                waitingForNetwork = false
                lastPlayerErrorMessage = null
                publishSessionExtras()
            } else {
                persistCurrentQueueState()
            }
        }

        override fun onMediaItemTransition(mediaItem: MediaItem?, reason: Int) {
            retriedExpiredUrlForMediaId = null
            sleepTimerManager.onTrackTransitionOrEnd(
                newMediaId = mediaItem?.mediaId,
                playbackEnded = false
            )
            persistCurrentQueueState()
        }

        override fun onPlayerError(error: PlaybackException) {
            val currentItem = player.currentMediaItem
            val videoId = currentItem?.mediaId
            if (!videoId.isNullOrBlank()) {
                // Evict possibly expired stream URL so next prepare() resolves a fresh one
                app.apiClient.invalidateStream(videoId)
            }

            val resumeIndex = player.currentMediaItemIndex.coerceAtLeast(0)
            val resumePositionMs = player.currentPosition.coerceAtLeast(0L)
            val isNetworkDown = !app.networkMonitor.checkCurrentConnectivity()

            if (isNetworkDown) {
                waitingForNetwork = true
                lastPlayerErrorMessage = "Waiting for internet connection..."
                publishSessionExtras()
                scheduleNetworkRecovery(resumeIndex, resumePositionMs)
                return
            }

            // Online transient or expired stream URL: perform one automatic fresh resolve retry
            if (!videoId.isNullOrBlank() && retriedExpiredUrlForMediaId != videoId) {
                retriedExpiredUrlForMediaId = videoId
                waitingForNetwork = false
                lastPlayerErrorMessage = null
                publishSessionExtras()
                player.seekTo(resumeIndex, resumePositionMs)
                player.prepare()
                player.play()
                return
            }

            // Otherwise wait for next network state change or user retry
            waitingForNetwork = false
            lastPlayerErrorMessage = error.message ?: "Playback error. Tap retry or wait for network."
            publishSessionExtras()
            scheduleNetworkRecovery(resumeIndex, resumePositionMs)
        }
    }

    private fun scheduleNetworkRecovery(resumeIndex: Int, resumePositionMs: Long) {
        networkRecoveryJob?.cancel()
        networkRecoveryJob = serviceScope.launch {
            if (!app.networkMonitor.isOnline.value) {
                app.networkMonitor.isOnline.first { it }
            } else {
                // If already online after an upstream drop, wait briefly then observe next drop/reconnect
                delay(3000L)
                if (!app.networkMonitor.checkCurrentConnectivity()) {
                    app.networkMonitor.isOnline.first { it }
                } else {
                    return@launch
                }
            }

            waitingForNetwork = false
            lastPlayerErrorMessage = null
            publishSessionExtras()

            if (player.mediaItemCount > 0 && resumeIndex < player.mediaItemCount) {
                player.seekTo(resumeIndex, resumePositionMs)
                player.prepare()
                player.play()
            }
        }
    }

    private fun startPeriodicPositionCheckpoint() {
        positionCheckpointJob?.cancel()
        positionCheckpointJob = serviceScope.launch {
            while (isActive) {
                delay(5_000L)
                if (player.isPlaying) {
                    persistCurrentQueueState()
                }
            }
        }
    }

    private fun persistCurrentQueueState() {
        val count = player.mediaItemCount
        if (count == 0) return

        val tracks = buildList {
            for (i in 0 until count) {
                Track.fromMediaItem(player.getMediaItemAt(i))?.let { add(it) }
            }
        }
        if (tracks.isEmpty()) return

        val index = player.currentMediaItemIndex.coerceIn(0, tracks.lastIndex)
        val posMs = player.currentPosition.coerceAtLeast(0L)
        serviceScope.launch {
            app.playbackStateStore.saveState(tracks, index, posMs)
        }
    }

    private fun publishSessionExtras() {
        val timer = sleepTimerManager.state()
        val extras = Bundle().apply {
            putString(PlaybackContract.EXTRA_SLEEP_MODE, timer.mode)
            putLong(PlaybackContract.EXTRA_SLEEP_END_ELAPSED_MS, timer.endElapsedRealtimeMs)
            putBoolean(PlaybackContract.EXTRA_SLEEP_FADING, timer.isFading)
            putBoolean(PlaybackContract.EXTRA_WAITING_FOR_NETWORK, waitingForNetwork)
            if (lastPlayerErrorMessage != null) {
                putString(PlaybackContract.EXTRA_PLAYER_ERROR, lastPlayerErrorMessage)
            }
        }
        mediaSession.setSessionExtras(extras)
    }

    private fun ensurePlaybackNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val nm = getSystemService(NotificationManager::class.java)
            val existing = nm.getNotificationChannel(PlaybackContract.CHANNEL_ID)
            if (existing == null) {
                val channel = NotificationChannel(
                    PlaybackContract.CHANNEL_ID,
                    getString(R.string.playback_channel_name),
                    NotificationManager.IMPORTANCE_LOW
                ).apply {
                    description = getString(R.string.playback_channel_description)
                    setShowBadge(false)
                }
                nm.createNotificationChannel(channel)
            }
        }
    }

    private inner class MoodsonixSessionCallback : MediaSession.Callback {

        override fun onConnect(
            session: MediaSession,
            controller: MediaSession.ControllerInfo
        ): MediaSession.ConnectionResult {
            val sessionCommands = MediaSession.ConnectionResult.DEFAULT_SESSION_COMMANDS.buildUpon()
                .add(SessionCommand(PlaybackContract.COMMAND_SLEEP_TIMER_START, Bundle.EMPTY))
                .add(SessionCommand(PlaybackContract.COMMAND_SLEEP_TIMER_END_OF_TRACK, Bundle.EMPTY))
                .add(SessionCommand(PlaybackContract.COMMAND_SLEEP_TIMER_CANCEL, Bundle.EMPTY))
                .add(SessionCommand(PlaybackContract.COMMAND_SET_API_BASE_URL, Bundle.EMPTY))
                .build()

            return MediaSession.ConnectionResult.AcceptedResultBuilder(session)
                .setAvailableSessionCommands(sessionCommands)
                .setAvailablePlayerCommands(MediaSession.ConnectionResult.DEFAULT_PLAYER_COMMANDS)
                .build()
        }

        override fun onCustomCommand(
            session: MediaSession,
            controller: MediaSession.ControllerInfo,
            customCommand: SessionCommand,
            args: Bundle
        ): ListenableFuture<SessionResult> {
            when (customCommand.customAction) {
                PlaybackContract.COMMAND_SLEEP_TIMER_START -> {
                    val minutes = args.getInt(PlaybackContract.ARG_DURATION_MINUTES, 15)
                    sleepTimerManager.startTimed(minutes)
                }
                PlaybackContract.COMMAND_SLEEP_TIMER_END_OF_TRACK -> {
                    sleepTimerManager.startEndOfTrack()
                }
                PlaybackContract.COMMAND_SLEEP_TIMER_CANCEL -> {
                    sleepTimerManager.cancel()
                }
                PlaybackContract.COMMAND_SET_API_BASE_URL -> {
                    val newUrl = args.getString(PlaybackContract.ARG_API_BASE_URL).orEmpty()
                    if (newUrl.isNotBlank()) {
                        app.apiClient.updateBaseUrl(newUrl)
                        serviceScope.launch {
                            app.playbackStateStore.saveApiBaseUrl(newUrl)
                        }
                    }
                }
            }
            return Futures.immediateFuture(SessionResult(SessionResult.RESULT_SUCCESS))
        }

        override fun onAddMediaItems(
            mediaSession: MediaSession,
            controller: MediaSession.ControllerInfo,
            mediaItems: MutableList<MediaItem>
        ): ListenableFuture<MutableList<MediaItem>> {
            val updated = mediaItems.map { item ->
                if (item.localConfiguration == null && item.mediaId.isNotBlank()) {
                    item.buildUpon()
                        .setUri(Track.buildLazyStreamUri(item.mediaId))
                        .build()
                } else {
                    item
                }
            }.toMutableList()
            return Futures.immediateFuture(updated)
        }

        /**
         * Restores the last queue, index, and position from DataStore when the user taps Play
         * from the notification, lock screen, or Bluetooth/headset button after process/service death.
         */
        override fun onPlaybackResumption(
            mediaSession: MediaSession,
            controller: MediaSession.ControllerInfo
        ): ListenableFuture<MediaSession.MediaItemsWithStartPosition> {
            return serviceScope.future {
                val saved = app.playbackStateStore.loadState()
                    ?: throw UnsupportedOperationException("No saved playback state to resume")
                val mediaItems = saved.queue.map { it.toMediaItem() }
                MediaSession.MediaItemsWithStartPosition(
                    mediaItems,
                    saved.currentIndex,
                    saved.positionMs
                )
            }
        }
    }
}
