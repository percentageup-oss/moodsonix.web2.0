package com.moodsonix.app

import android.app.Application
import com.moodsonix.app.data.network.MoodsonixApiClient
import com.moodsonix.app.data.network.NetworkMonitor
import com.moodsonix.app.data.storage.PlaybackStateStore

class MoodsonixApplication : Application() {
    lateinit var apiClient: MoodsonixApiClient
        private set
    lateinit var networkMonitor: NetworkMonitor
        private set
    lateinit var playbackStateStore: PlaybackStateStore
        private set

    override fun onCreate() {
        super.onCreate()
        apiClient = MoodsonixApiClient(BuildConfig.API_BASE_URL)
        networkMonitor = NetworkMonitor(this)
        playbackStateStore = PlaybackStateStore(this)
    }
}
