package app.ui.energy

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.TopAppBarColors
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp

/**
 * A page on pure black or pure white, with room for one [StageLight] behind everything. Content is
 * laid out below the top bar, not under it, so the bar needs no background of its own and the light
 * runs through it. The padding handed to [content] therefore has no top.
 */
@Composable
fun EnergyScaffold(
  modifier: Modifier = Modifier,
  topBar: @Composable () -> Unit = {},
  bottomBar: @Composable () -> Unit = {},
  snackbarHost: @Composable () -> Unit = {},
  content: @Composable (PaddingValues) -> Unit,
) {
  val stage = remember { EnergyStage() }
  CompositionLocalProvider(LocalEnergyStage provides stage) {
    Scaffold(
      modifier = modifier.background(MaterialTheme.colorScheme.background).stageLight(stage),
      topBar = topBar,
      bottomBar = bottomBar,
      snackbarHost = snackbarHost,
      containerColor = Color.Transparent,
      contentColor = MaterialTheme.colorScheme.onSurface,
    ) { p ->
      Box(Modifier.fillMaxSize().padding(top = p.calculateTopPadding())) {
        content(PaddingValues(bottom = p.calculateBottomPadding()))
      }
    }
  }
}

/** Top bar colours for an [EnergyScaffold]: the page shows through. */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun energyTopBarColors(): TopAppBarColors =
  TopAppBarDefaults.topAppBarColors(containerColor = Color.Transparent, scrolledContainerColor = Color.Transparent)

/** The gap between panels. */
val PanelGap = 8.dp
