package com.moodsonix.app.playback

import android.os.SystemClock
import androidx.media3.common.Player
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch

class SleepTimerManager(
    private val player: Player,
    private val scope: CoroutineScope,
    private val onStateChanged: (SleepTimerState) -> Unit
) {
    private var timerJob: Job? = null
    private var currentState: SleepTimerState = SleepTimerState()
    private var activeTrackMediaId: String? = null

    fun state(): SleepTimerState = currentState

    fun startTimed(minutes: Int) {
        val safeMinutes = minutes.coerceAtLeast(1)
        timerJob?.cancel()
        player.volume = 1.0f

        val endElapsedMs = SystemClock.elapsedRealtime() + safeMinutes * 60_000L
        currentState = SleepTimerState(
            mode = PlaybackContract.SLEEP_MODE_TIMED,
            endElapsedRealtimeMs = endElapsedMs,
            isFading = false
        )
        onStateChanged(currentState)

        timerJob = scope.launch {
            while (isActive) {
                val remainingMs = endElapsedMs - SystemClock.elapsedRealtime()
                if (remainingMs <= 0L) {
                    finishAndPause()
                    break
                }

                if (remainingMs <= FADE_DURATION_MS) {
                    val fraction = (remainingMs.toFloat() / FADE_DURATION_MS.toFloat()).coerceIn(0f, 1f)
                    player.volume = fraction
                    if (!currentState.isFading) {
                        currentState = currentState.copy(isFading = true)
                        onStateChanged(currentState)
                    }
                    delay(FADE_STEP_DELAY_MS)
                } else {
                    player.volume = 1.0f
                    val delayToFadeStart = (remainingMs - FADE_DURATION_MS).coerceAtMost(500L)
                    delay(delayToFadeStart.coerceAtLeast(100L))
                }
            }
        }
    }

    fun startEndOfTrack() {
        timerJob?.cancel()
        player.volume = 1.0f
        activeTrackMediaId = player.currentMediaItem?.mediaId

        currentState = SleepTimerState(
            mode = PlaybackContract.SLEEP_MODE_END_OF_TRACK,
            endElapsedRealtimeMs = 0L,
            isFading = false
        )
        onStateChanged(currentState)

        timerJob = scope.launch {
            while (isActive) {
                val durationMs = player.duration
                val positionMs = player.currentPosition
                if (durationMs > 0L && positionMs >= 0L) {
                    val remainingMs = durationMs - positionMs
                    if (remainingMs <= 0L) {
                        finishAndPause()
                        break
                    }
                    if (remainingMs <= FADE_DURATION_MS && player.isPlaying) {
                        val fraction = (remainingMs.toFloat() / FADE_DURATION_MS.toFloat()).coerceIn(0f, 1f)
                        player.volume = fraction
                        if (!currentState.isFading) {
                            currentState = currentState.copy(isFading = true)
                            onStateChanged(currentState)
                        }
                        delay(FADE_STEP_DELAY_MS)
                        continue
                    }
                }
                delay(250L)
            }
        }
    }

    fun onTrackTransitionOrEnd(newMediaId: String?, playbackEnded: Boolean) {
        if (currentState.mode != PlaybackContract.SLEEP_MODE_END_OF_TRACK) return

        val trackChanged = activeTrackMediaId != null && newMediaId != activeTrackMediaId
        if (playbackEnded || trackChanged) {
            finishAndPause()
        }
    }

    fun cancel() {
        timerJob?.cancel()
        timerJob = null
        player.volume = 1.0f
        activeTrackMediaId = null
        if (currentState.isActive) {
            currentState = SleepTimerState()
            onStateChanged(currentState)
        }
    }

    private fun finishAndPause() {
        timerJob?.cancel()
        timerJob = null
        player.playWhenReady = false
        player.pause()
        player.volume = 1.0f
        activeTrackMediaId = null
        currentState = SleepTimerState()
        onStateChanged(currentState)
    }

    companion object {
        private const val FADE_DURATION_MS = 10_000L
        private const val FADE_STEP_DELAY_MS = 200L
    }
}
