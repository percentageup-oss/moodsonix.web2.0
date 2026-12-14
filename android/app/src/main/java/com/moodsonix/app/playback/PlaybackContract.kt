package com.moodsonix.app.playback

object PlaybackContract {
    const val CHANNEL_ID = "moodsonix_playback"
    const val NOTIFICATION_ID = 1001

    const val COMMAND_SLEEP_TIMER_START = "com.moodsonix.app.SLEEP_TIMER_START"
    const val COMMAND_SLEEP_TIMER_END_OF_TRACK = "com.moodsonix.app.SLEEP_TIMER_END_OF_TRACK"
    const val COMMAND_SLEEP_TIMER_CANCEL = "com.moodsonix.app.SLEEP_TIMER_CANCEL"
    const val COMMAND_SET_API_BASE_URL = "com.moodsonix.app.SET_API_BASE_URL"

    const val ARG_DURATION_MINUTES = "duration_minutes"
    const val ARG_API_BASE_URL = "api_base_url"

    const val EXTRA_SLEEP_MODE = "sleep_mode"
    const val EXTRA_SLEEP_END_ELAPSED_MS = "sleep_end_elapsed_ms"
    const val EXTRA_SLEEP_FADING = "sleep_fading"
    const val EXTRA_WAITING_FOR_NETWORK = "waiting_for_network"
    const val EXTRA_PLAYER_ERROR = "player_error"

    const val SLEEP_MODE_OFF = "OFF"
    const val SLEEP_MODE_TIMED = "TIMED"
    const val SLEEP_MODE_END_OF_TRACK = "END_OF_TRACK"
}

enum class SleepTimerOption(val label: String, val minutes: Int?) {
    OFF("Off", null),
    MIN_5("5 min", 5),
    MIN_10("10 min", 10),
    MIN_15("15 min", 15),
    MIN_30("30 min", 30),
    MIN_45("45 min", 45),
    MIN_60("60 min", 60),
    END_OF_SONG("End of current song", null),
    CUSTOM("Custom", null)
}

data class SleepTimerState(
    val mode: String = PlaybackContract.SLEEP_MODE_OFF,
    val endElapsedRealtimeMs: Long = 0L,
    val isFading: Boolean = false
) {
    val isActive: Boolean
        get() = mode != PlaybackContract.SLEEP_MODE_OFF
}
