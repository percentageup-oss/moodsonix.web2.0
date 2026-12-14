package com.moodsonix.app.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

val MidnightBg = Color(0xFF0A0A0F)
val MidnightSurface = Color(0xFF111118)
val MidnightSurfaceSecondary = Color(0xFF181820)
val MidnightSurfaceElevated = Color(0xFF20202A)
val AccentLime = Color(0xFFC8F542)
val TextPrimary = Color(0xFFF5F5F7)
val TextSecondary = Color(0xFFA0A0AA)
val TextMuted = Color(0xFF696975)

private val MoodsonixColorScheme = darkColorScheme(
    primary = AccentLime,
    onPrimary = Color.Black,
    secondary = AccentLime,
    onSecondary = Color.Black,
    background = MidnightBg,
    onBackground = TextPrimary,
    surface = MidnightSurface,
    onSurface = TextPrimary,
    surfaceVariant = MidnightSurfaceSecondary,
    onSurfaceVariant = TextSecondary
)

@Composable
fun MoodsonixTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = MoodsonixColorScheme,
        content = content
    )
}
