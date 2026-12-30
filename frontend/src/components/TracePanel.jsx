import { Box, Chip, Paper, Stack, Typography } from "@mui/material";
import TimelineRoundedIcon from "@mui/icons-material/TimelineRounded";
import SpeedRoundedIcon from "@mui/icons-material/SpeedRounded";
import TokenRoundedIcon from "@mui/icons-material/TokenRounded";
import LayersRoundedIcon from "@mui/icons-material/LayersRounded";

const TOOL_TONES = {
  list_files: { bg: "primary.light", color: "primary.main" },
  read_file: { bg: "success.light", color: "success.main" },
  grep_symbol: { bg: "warning.light", color: "warning.main" },
  git_status_and_diff: { bg: "surfaceTones.containerHigh", color: "text.primary" },
};

export default function TracePanel({ result, asking }) {
  const steps = result?.steps || [];

  return (
    <Paper
      elevation={0}
      sx={{
        p: 2.5,
        border: 1,
        borderColor: "divider",
        bgcolor: "background.paper",
        display: "flex",
        flexDirection: "column",
        gap: 2,
        minHeight: 520,
      }}
    >
      <Box>
        <Typography variant="subtitle1">Live Agent Trace</Typography>
        <Typography variant="caption" color="text.secondary">
          Observe -&gt; Think -&gt; Act execution timeline from the backend
        </Typography>
      </Box>

      {result ? (
        <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}>
          <Chip
            size="small"
            icon={<LayersRoundedIcon fontSize="small" />}
            label={`${steps.length} steps`}
            sx={{ bgcolor: "surfaceTones.container" }}
          />
          <Chip
            size="small"
            icon={<TokenRoundedIcon fontSize="small" />}
            label={`${result.total_tokens} tokens`}
            sx={{ bgcolor: "surfaceTones.container" }}
          />
          <Chip
            size="small"
            icon={<SpeedRoundedIcon fontSize="small" />}
            label={`${result.total_latency_ms.toFixed(0)} ms`}
            sx={{ bgcolor: "surfaceTones.container" }}
          />
        </Box>
      ) : null}

      {steps.length > 0 ? (
        <Stack spacing={0} sx={{ flexGrow: 1 }}>
          {steps.map((step, index) => {
            const tone = TOOL_TONES[step.tool_name] || {
              bg: "surfaceTones.container",
              color: "text.primary",
            };
            const isLast = index === steps.length - 1;
            return (
              <Box
                key={`${step.tool_name}-${index}`}
                sx={{ display: "flex", gap: 1.5, position: "relative" }}
              >
                <Box
                  sx={{
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    width: 24,
                    flexShrink: 0,
                  }}
                >
                  <Box
                    sx={{
                      width: 24,
                      height: 24,
                      borderRadius: "50%",
                      display: "grid",
                      placeItems: "center",
                      bgcolor: "primary.light",
                      color: "primary.main",
                      fontSize: "0.75rem",
                      fontWeight: 700,
                    }}
                  >
                    {index + 1}
                  </Box>
                  {!isLast ? (
                    <Box
                      sx={{
                        width: 2,
                        flexGrow: 1,
                        bgcolor: "divider",
                        my: 0.5,
                        minHeight: 16,
                      }}
                    />
                  ) : null}
                </Box>

                <Box
                  sx={{
                    flexGrow: 1,
                    minWidth: 0,
                    mb: isLast ? 0 : 2,
                    p: 1.5,
                    borderRadius: 3,
                    border: 1,
                    borderColor: "divider",
                    bgcolor: "surfaceTones.containerLow",
                  }}
                >
                  <Stack
                    direction="row"
                    justifyContent="space-between"
                    alignItems="center"
                    spacing={1}
                    sx={{ mb: 1 }}
                  >
                    <Chip
                      size="small"
                      label={step.tool_name}
                      sx={{
                        bgcolor: tone.bg,
                        color: tone.color,
                        fontFamily: "'JetBrains Mono', monospace",
                        fontSize: "0.75rem",
                        fontWeight: 600,
                      }}
                    />
                    <Typography
                      variant="caption"
                      color="text.secondary"
                      sx={{ fontFamily: "'JetBrains Mono', monospace" }}
                    >
                      {step.duration_ms.toFixed(1)} ms
                    </Typography>
                  </Stack>

                  <Box
                    component="pre"
                    sx={{
                      m: 0,
                      mb: 1,
                      p: 1,
                      borderRadius: 2,
                      bgcolor: "surfaceTones.codeBg",
                      fontSize: "0.75rem",
                      overflowX: "auto",
                      color: "text.primary",
                    }}
                  >
                    {JSON.stringify(step.arguments, null, 2)}
                  </Box>

                  <Box
                    component="pre"
                    sx={{
                      m: 0,
                      p: 1,
                      borderRadius: 2,
                      bgcolor: "surfaceTones.codeBg",
                      fontSize: "0.72rem",
                      color: "text.secondary",
                      whiteSpace: "pre-wrap",
                      wordBreak: "break-word",
                      maxHeight: 150,
                      overflowY: "auto",
                    }}
                  >
                    {step.result_preview}
                  </Box>
                </Box>
              </Box>
            );
          })}
        </Stack>
      ) : (
        <Box
          sx={{
            flexGrow: 1,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            textAlign: "center",
            gap: 1.5,
            py: 6,
            px: 3,
          }}
        >
          <Box
            sx={{
              width: 52,
              height: 52,
              borderRadius: 4,
              display: "grid",
              placeItems: "center",
              bgcolor: "surfaceTones.container",
              color: "text.secondary",
            }}
          >
            <TimelineRoundedIcon />
          </Box>
          <Typography variant="subtitle2">
            {asking ? "Waiting for tool execution trace..." : "No tool trace yet"}
          </Typography>
          <Typography variant="body2" color="text.secondary" maxWidth={320}>
            {asking
              ? "Steps will appear here as soon as the backend completes the agent run."
              : "Every live tool call, argument payload, result preview, and latency metric will render here after you submit a query."}
          </Typography>
        </Box>
      )}
    </Paper>
  );
}
