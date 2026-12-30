import { useState } from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Divider,
  Paper,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import SendRoundedIcon from "@mui/icons-material/SendRounded";
import AutoAwesomeOutlinedIcon from "@mui/icons-material/AutoAwesomeOutlined";
import BookmarkBorderRoundedIcon from "@mui/icons-material/BookmarkBorderRounded";
import CheckRoundedIcon from "@mui/icons-material/CheckRounded";

const STARTER_PROMPTS = [
  "Explain the project architecture",
  "Find where API endpoints are defined",
  "Inspect recent Git changes and status",
  "Locate potential error-handling bugs",
];

const INLINE_TOKEN_REGEX =
  /(`[^`]+`|\*\*[^*]+\*\*|[A-Za-z0-9_.-]+(?:\/[A-Za-z0-9_.-]+)*\.[A-Za-z0-9]+:\d+)/g;

const PURE_CITATION_REGEX =
  /^[A-Za-z0-9_.-]+(?:\/[A-Za-z0-9_.-]+)*\.[A-Za-z0-9]+:\d+$/;

function CitationChip({ label, onCopyCitation, selectedCitation }) {
  const isSelected = selectedCitation === label;
  return (
    <Chip
      size="small"
      label={label}
      onClick={() => onCopyCitation(label)}
      icon={isSelected ? <CheckRoundedIcon fontSize="small" /> : undefined}
      sx={{
        mx: 0.35,
        my: 0.15,
        height: 22,
        fontSize: "0.75rem",
        fontFamily: "'JetBrains Mono', monospace",
        bgcolor: isSelected ? "success.light" : "primary.light",
        color: isSelected ? "success.main" : "primary.main",
        cursor: "pointer",
        verticalAlign: "middle",
      }}
    />
  );
}

function renderInline(text, onCopyCitation, selectedCitation, keyPrefix) {
  const parts = text.split(INLINE_TOKEN_REGEX);
  return parts.map((part, index) => {
    if (!part) {
      return null;
    }
    const key = `${keyPrefix}-${index}`;
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      const inner = part.slice(1, -1).trim();
      if (PURE_CITATION_REGEX.test(inner)) {
        return (
          <CitationChip
            key={key}
            label={inner}
            onCopyCitation={onCopyCitation}
            selectedCitation={selectedCitation}
          />
        );
      }
      return (
        <Box
          component="code"
          key={key}
          sx={{
            px: 0.65,
            py: 0.15,
            borderRadius: 1,
            bgcolor: "surfaceTones.codeBg",
            border: 1,
            borderColor: "divider",
            fontSize: "0.82em",
            fontFamily: "'JetBrains Mono', monospace",
          }}
        >
          {inner}
        </Box>
      );
    }
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <Box component="strong" key={key} sx={{ fontWeight: 600 }}>
          {renderInline(
            part.slice(2, -2),
            onCopyCitation,
            selectedCitation,
            `${key}-b`
          )}
        </Box>
      );
    }
    if (PURE_CITATION_REGEX.test(part)) {
      return (
        <CitationChip
          key={key}
          label={part}
          onCopyCitation={onCopyCitation}
          selectedCitation={selectedCitation}
        />
      );
    }
    return (
      <Box component="span" key={key}>
        {part}
      </Box>
    );
  });
}

function renderMarkdownAnswer(text, onCopyCitation, selectedCitation) {
  const lines = text.split(/\r?\n/);
  const blocks = [];
  let listItems = [];

  const flushList = (keySuffix) => {
    if (listItems.length === 0) {
      return;
    }
    blocks.push(
      <Box
        component="ul"
        key={`ul-${keySuffix}`}
        sx={{ m: 0, pl: 2.5, display: "flex", flexDirection: "column", gap: 0.75 }}
      >
        {listItems.map((item, idx) => (
          <Box component="li" key={idx} sx={{ lineHeight: 1.65 }}>
            {renderInline(item, onCopyCitation, selectedCitation, `li-${keySuffix}-${idx}`)}
          </Box>
        ))}
      </Box>
    );
    listItems = [];
  };

  lines.forEach((rawLine, index) => {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      flushList(index);
      return;
    }
    const bulletMatch = trimmed.match(/^[-*]\s+(.*)$/);
    if (bulletMatch) {
      listItems.push(bulletMatch[1]);
      return;
    }
    flushList(index);
    const headingMatch = trimmed.match(/^(#{1,4})\s+(.*)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      blocks.push(
        <Typography
          key={`h-${index}`}
          variant={level <= 2 ? "subtitle1" : "subtitle2"}
          sx={{
            mt: blocks.length === 0 ? 0 : 1,
            fontWeight: 600,
            color: "text.primary",
          }}
        >
          {renderInline(
            headingMatch[2],
            onCopyCitation,
            selectedCitation,
            `h-${index}`
          )}
        </Typography>
      );
      return;
    }
    blocks.push(
      <Typography
        key={`p-${index}`}
        variant="body2"
        sx={{ lineHeight: 1.7, fontSize: "0.935rem", color: "text.primary" }}
      >
        {renderInline(trimmed, onCopyCitation, selectedCitation, `p-${index}`)}
      </Typography>
    );
  });

  flushList("end");
  return (
    <Stack spacing={1.25}>
      {blocks}
    </Stack>
  );
}

export default function AnswerPanel({
  query,
  onQueryChange,
  onAsk,
  asking,
  askError,
  result,
  repoReady,
}) {
  const [selectedCitation, setSelectedCitation] = useState("");

  const handleCopyCitation = (citationLabel) => {
    setSelectedCitation(citationLabel);
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(citationLabel).catch(() => {});
    }
    setTimeout(() => {
      setSelectedCitation((prev) => (prev === citationLabel ? "" : prev));
    }, 1800);
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    onAsk();
  };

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
      <Stack direction="row" justifyContent="space-between" alignItems="center">
        <Box>
          <Typography variant="subtitle1">Chat &amp; Cited Answer</Typography>
          <Typography variant="caption" color="text.secondary">
            Ask architecture or debugging questions grounded in live tool reads
          </Typography>
        </Box>
        {result ? (
          <Chip
            size="small"
            label={`${result.total_latency_ms.toFixed(0)} ms`}
            sx={{ bgcolor: "surfaceTones.container", fontFamily: "'JetBrains Mono', monospace" }}
          />
        ) : null}
      </Stack>

      <Box component="form" onSubmit={handleSubmit}>
        <Stack spacing={1.5}>
          <TextField
            fullWidth
            multiline
            minRows={2}
            maxRows={5}
            placeholder={
              repoReady
                ? "Ask anything about the inspected repository..."
                : "Inspect a local repository path above to start asking questions"
            }
            value={query}
            onChange={(event) => onQueryChange(event.target.value)}
            disabled={asking}
          />

          <Stack
            direction={{ xs: "column", sm: "row" }}
            spacing={1}
            justifyContent="space-between"
            alignItems={{ xs: "stretch", sm: "center" }}
          >
            <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.75 }}>
              {STARTER_PROMPTS.map((prompt) => (
                <Chip
                  key={prompt}
                  label={prompt}
                  size="small"
                  variant="outlined"
                  onClick={() => onQueryChange(prompt)}
                  sx={{
                    borderColor: "divider",
                    color: "text.secondary",
                    cursor: "pointer",
                  }}
                />
              ))}
            </Box>
            <Button
              type="submit"
              variant="contained"
              disableElevation
              disabled={asking || !repoReady || !query.trim()}
              endIcon={
                asking ? (
                  <CircularProgress size={16} color="inherit" />
                ) : (
                  <SendRoundedIcon fontSize="small" />
                )
              }
              sx={{ whiteSpace: "nowrap", flexShrink: 0 }}
            >
              {asking ? "Analyzing..." : "Ask Agent"}
            </Button>
          </Stack>
        </Stack>
      </Box>

      {askError ? (
        <Alert severity="error" sx={{ borderRadius: 2.5 }}>
          {askError}
        </Alert>
      ) : null}

      <Divider />

      {asking ? (
        <Box
          sx={{
            flexGrow: 1,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: 1.5,
            py: 6,
          }}
        >
          <CircularProgress size={32} />
          <Typography variant="body2" color="text.secondary">
            Running live Observe -&gt; Think -&gt; Act loop against the repository...
          </Typography>
        </Box>
      ) : result ? (
        <Stack spacing={2} sx={{ flexGrow: 1 }}>
          {result.steps_limit_reached ? (
            <Alert severity="warning" sx={{ borderRadius: 2.5 }}>
              Step limit reached before the agent finished exploring. Answer synthesized from gathered observations.
            </Alert>
          ) : null}

          <Box
            sx={{
              p: 2.25,
              borderRadius: 3,
              bgcolor: "surfaceTones.containerLow",
              border: 1,
              borderColor: "divider",
              fontSize: "0.935rem",
            }}
          >
            {renderMarkdownAnswer(result.answer, handleCopyCitation, selectedCitation)}
          </Box>

          {result.citations && result.citations.length > 0 ? (
            <Box>
              <Stack direction="row" spacing={0.75} alignItems="center" sx={{ mb: 1 }}>
                <BookmarkBorderRoundedIcon fontSize="small" color="primary" />
                <Typography variant="subtitle2">
                  Extracted Citations ({result.citations.length})
                </Typography>
              </Stack>
              <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.75 }}>
                {result.citations.map((citation) => {
                  const label = `${citation.file_path}:${citation.line_number}`;
                  const isSelected = selectedCitation === label;
                  return (
                    <Chip
                      key={label}
                      size="small"
                      label={label}
                      onClick={() => handleCopyCitation(label)}
                      icon={isSelected ? <CheckRoundedIcon fontSize="small" /> : undefined}
                      sx={{
                        fontFamily: "'JetBrains Mono', monospace",
                        fontSize: "0.75rem",
                        bgcolor: isSelected ? "success.light" : "primary.light",
                        color: isSelected ? "success.main" : "primary.main",
                        cursor: "pointer",
                      }}
                    />
                  );
                })}
              </Box>
            </Box>
          ) : null}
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
            <AutoAwesomeOutlinedIcon />
          </Box>
          <Typography variant="subtitle2">
            {repoReady ? "Ready to analyze" : "No repository inspected yet"}
          </Typography>
          <Typography variant="body2" color="text.secondary" maxWidth={380}>
            {repoReady
              ? "Pick a starter prompt or type a question above to run a live tool-calling inspection with exact file:line citations."
              : "Enter a local folder path in the Repository Bar and click Inspect Repo to begin."}
          </Typography>
        </Box>
      )}
    </Paper>
  );
}
