import {
  AppBar,
  Box,
  Chip,
  IconButton,
  Toolbar,
  Tooltip,
  Typography,
} from "@mui/material";
import DarkModeRoundedIcon from "@mui/icons-material/DarkModeRounded";
import LightModeRoundedIcon from "@mui/icons-material/LightModeRounded";
import TerminalRoundedIcon from "@mui/icons-material/TerminalRounded";

export default function TopBar({ modelName, mode, onToggleMode }) {
  return (
    <AppBar
      position="sticky"
      elevation={0}
      sx={{
        bgcolor: "background.paper",
        color: "text.primary",
        borderBottom: 1,
        borderColor: "divider",
      }}
    >
      <Toolbar sx={{ gap: 2, minHeight: 64 }}>
        <Box
          sx={{
            width: 38,
            height: 38,
            borderRadius: 2.5,
            display: "grid",
            placeItems: "center",
            bgcolor: "primary.light",
            color: "primary.main",
          }}
        >
          <TerminalRoundedIcon fontSize="small" />
        </Box>
        <Box sx={{ flexGrow: 1, minWidth: 0 }}>
          <Typography variant="h6" noWrap>
            Codebase Agent
          </Typography>
          <Typography variant="caption" color="text.secondary" noWrap>
            Autonomous tool-calling architecture and bug analysis
          </Typography>
        </Box>
        {modelName ? (
          <Chip
            label={modelName}
            size="small"
            sx={{
              bgcolor: "primary.light",
              color: "primary.main",
              fontFamily: "'JetBrains Mono', monospace",
              fontWeight: 600,
              fontSize: "0.75rem",
            }}
          />
        ) : null}
        <Tooltip title={mode === "dark" ? "Switch to light mode" : "Switch to dark mode"}>
          <IconButton
            onClick={onToggleMode}
            color="inherit"
            aria-label="Toggle color mode"
            sx={{
              border: 1,
              borderColor: "divider",
              bgcolor: "surfaceTones.containerLow",
            }}
          >
            {mode === "dark" ? (
              <LightModeRoundedIcon fontSize="small" />
            ) : (
              <DarkModeRoundedIcon fontSize="small" />
            )}
          </IconButton>
        </Tooltip>
      </Toolbar>
    </AppBar>
  );
}
