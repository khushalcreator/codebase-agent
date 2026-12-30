import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  InputAdornment,
  Paper,
  Stack,
  TextField,
} from "@mui/material";
import FolderOpenRoundedIcon from "@mui/icons-material/FolderOpenRounded";
import InsertDriveFileOutlinedIcon from "@mui/icons-material/InsertDriveFileOutlined";
import AccountTreeRoundedIcon from "@mui/icons-material/AccountTreeRounded";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";

export default function RepoBar({
  repoPath,
  onRepoPathChange,
  onInspect,
  inspecting,
  repoInfo,
  inspectError,
}) {
  const handleSubmit = (event) => {
    event.preventDefault();
    onInspect();
  };

  return (
    <Paper
      elevation={0}
      component="form"
      noValidate
      onSubmit={handleSubmit}
      sx={{
        p: 2,
        border: 1,
        borderColor: "divider",
        bgcolor: "background.paper",
      }}
    >
      <Stack
        direction={{ xs: "column", md: "row" }}
        spacing={1.5}
        alignItems={{ xs: "stretch", md: "center" }}
      >
        <TextField
          fullWidth
          size="small"
          label="Local Repository Path or GitHub URL"
          placeholder="D:\projects\my-repo or https://github.com/owner/repo.git"
          value={repoPath}
          onChange={(event) => onRepoPathChange(event.target.value)}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <FolderOpenRoundedIcon fontSize="small" color="action" />
              </InputAdornment>
            ),
            sx: {
              fontFamily: "'JetBrains Mono', monospace",
              fontSize: "0.875rem",
            },
          }}
        />
        <Button
          type="submit"
          variant="contained"
          disableElevation
          disabled={inspecting || !repoPath.trim()}
          startIcon={
            inspecting ? (
              <CircularProgress size={16} color="inherit" />
            ) : (
              <SearchRoundedIcon fontSize="small" />
            )
          }
          sx={{ whiteSpace: "nowrap", height: 40, px: 3 }}
        >
          {inspecting ? "Inspecting..." : "Inspect Repo"}
        </Button>
      </Stack>

      {repoInfo ? (
        <Box sx={{ mt: 1.5, display: "flex", flexWrap: "wrap", gap: 1, alignItems: "center" }}>
          <Chip
            size="small"
            icon={<InsertDriveFileOutlinedIcon fontSize="small" />}
            label={`${repoInfo.file_count} files`}
            sx={{ bgcolor: "surfaceTones.container", color: "text.primary" }}
          />
          <Chip
            size="small"
            icon={<AccountTreeRoundedIcon fontSize="small" />}
            label={repoInfo.is_git_repo ? "Git repository" : "Not a Git repo"}
            sx={{
              bgcolor: repoInfo.is_git_repo ? "success.light" : "surfaceTones.container",
              color: repoInfo.is_git_repo ? "success.main" : "text.secondary",
            }}
          />
          <Chip
            size="small"
            label={repoInfo.repo_path}
            sx={{
              maxWidth: "100%",
              bgcolor: "surfaceTones.containerLow",
              fontFamily: "'JetBrains Mono', monospace",
              fontSize: "0.75rem",
            }}
          />
        </Box>
      ) : null}

      {inspectError ? (
        <Alert severity="error" sx={{ mt: 1.5, borderRadius: 2.5 }}>
          {inspectError}
        </Alert>
      ) : null}
    </Paper>
  );
}
