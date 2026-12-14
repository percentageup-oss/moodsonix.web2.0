package com.moodsonix.app.ui.components

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Bedtime
import androidx.compose.material.icons.rounded.Check
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.moodsonix.app.playback.PlaybackContract
import com.moodsonix.app.playback.SleepTimerOption
import com.moodsonix.app.playback.SleepTimerState
import com.moodsonix.app.ui.theme.AccentLime
import com.moodsonix.app.ui.theme.MidnightSurface
import com.moodsonix.app.ui.theme.TextPrimary
import com.moodsonix.app.ui.theme.TextSecondary

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun SleepTimerSheet(
    timerState: SleepTimerState,
    remainingSeconds: Long,
    onSelectMinutes: (Int) -> Unit,
    onSelectEndOfTrack: () -> Unit,
    onCancelTimer: () -> Unit,
    onDismiss: () -> Unit
) {
    var showCustomInput by remember { mutableStateOf(false) }
    var customMinutesText by remember { mutableStateOf("20") }

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        containerColor = MidnightSurface,
        contentColor = TextPrimary
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 20.dp, vertical = 8.dp)
                .padding(bottom = 24.dp)
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Icon(Icons.Rounded.Bedtime, contentDescription = null, tint = AccentLime)
                Column {
                    Text(
                        text = "Sleep Timer",
                        fontSize = 18.sp,
                        fontWeight = FontWeight.Bold,
                        color = TextPrimary
                    )
                    if (timerState.isActive) {
                        val subtitle = when (timerState.mode) {
                            PlaybackContract.SLEEP_MODE_END_OF_TRACK ->
                                if (timerState.isFading) "Fading out at end of track..." else "Stops at end of current song"
                            else -> {
                                val mins = remainingSeconds / 60
                                val secs = remainingSeconds % 60
                                val label = "%d:%02d".format(mins, secs)
                                if (timerState.isFading) "Fading out ($label)" else "Remaining: $label"
                            }
                        }
                        Text(
                            text = subtitle,
                            fontSize = 13.sp,
                            color = AccentLime,
                            fontWeight = FontWeight.Medium
                        )
                    } else {
                        Text(
                            text = "Fades volume out smoothly over the last 10 seconds",
                            fontSize = 12.sp,
                            color = TextSecondary
                        )
                    }
                }
            }

            Spacer(Modifier.height(14.dp))
            HorizontalDivider(color = Color.White.copy(alpha = 0.08f))

            SleepTimerOption.entries.forEach { option ->
                when (option) {
                    SleepTimerOption.CUSTOM -> {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clickable { showCustomInput = !showCustomInput }
                                .padding(vertical = 12.dp),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(option.label, fontSize = 15.sp, color = TextPrimary)
                        }
                        if (showCustomInput) {
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(bottom = 10.dp),
                                horizontalArrangement = Arrangement.spacedBy(8.dp),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                OutlinedTextField(
                                    value = customMinutesText,
                                    onValueChange = { input ->
                                        customMinutesText = input.filter { it.isDigit() }.take(3)
                                    },
                                    label = { Text("Minutes") },
                                    singleLine = true,
                                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                                    modifier = Modifier.weight(1f)
                                )
                                Button(
                                    onClick = {
                                        val mins = customMinutesText.toIntOrNull() ?: 0
                                        if (mins > 0) {
                                            onSelectMinutes(mins)
                                            onDismiss()
                                        }
                                    },
                                    colors = ButtonDefaults.buttonColors(
                                        containerColor = AccentLime,
                                        contentColor = Color.Black
                                    )
                                ) {
                                    Text("Start", fontWeight = FontWeight.SemiBold)
                                }
                            }
                        }
                    }

                    SleepTimerOption.END_OF_SONG -> {
                        val selected = timerState.mode == PlaybackContract.SLEEP_MODE_END_OF_TRACK
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clickable {
                                    onSelectEndOfTrack()
                                    onDismiss()
                                }
                                .padding(vertical = 12.dp),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                text = option.label,
                                fontSize = 15.sp,
                                color = if (selected) AccentLime else TextPrimary,
                                fontWeight = if (selected) FontWeight.SemiBold else FontWeight.Normal
                            )
                            if (selected) {
                                Icon(Icons.Rounded.Check, contentDescription = null, tint = AccentLime)
                            }
                        }
                    }

                    SleepTimerOption.OFF -> {
                        val selected = !timerState.isActive
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clickable {
                                    onCancelTimer()
                                    onDismiss()
                                }
                                .padding(vertical = 12.dp),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                text = option.label,
                                fontSize = 15.sp,
                                color = if (selected) AccentLime else TextSecondary
                            )
                            if (selected) {
                                Icon(Icons.Rounded.Check, contentDescription = null, tint = AccentLime)
                            }
                        }
                    }

                    else -> {
                        val mins = option.minutes ?: return@forEach
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clickable {
                                    onSelectMinutes(mins)
                                    onDismiss()
                                }
                                .padding(vertical = 12.dp),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(option.label, fontSize = 15.sp, color = TextPrimary)
                        }
                    }
                }
            }
        }
    }
}
