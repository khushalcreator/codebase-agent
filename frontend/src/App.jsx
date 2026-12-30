import { useEffect, useMemo, useState } from "react";
import {
  Alert,
  Box,
  Container,
  CssBaseline,
  Stack,
  ThemeProvider,
} from "@mui/material";
import { askAgent, fetchConfig, inspectRepo } from "./api";
import { buildTheme } from "./theme";
import TopBar from "./components/TopBar";
import RepoBar from "./components/RepoBar";
import AnswerPanel from "./components/AnswerPanel";
import TracePanel from "./components/TracePanel";

export default function App() {
  const [mode, setMode] = useState("dark");
  const [modelName, setModelName] = useState("");
  const [configError, setConfigError] = useState("");
  const [repoPath, setRepoPath] = useState("");
  const [repoInfo, setRepoInfo] = useState(null);
  const [inspecting, setInspecting] = useState(false);
  const [inspectError, setInspectError] = useState("");
  const [query, setQuery] = useState("");
  const [asking, setAsking] = useState(false);
  const [askError, setAskError] = useState("");
  const [result, setResult] = useState(null);

  const theme = useMemo(() => buildTheme(mode), [mode]);

  useEffect(() => {
    let active = true;
    fetchConfig()
      .then((data) => {
        if (active) {
          setModelName(data.model);
          setConfigError("");
        }
      })
      .catch((error) => {
        if (active) {
          setConfigError(error.message);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const handleToggleMode = () => {
    setMode((prev) => (prev === "dark" ? "light" : "dark"));
  };

  const handleInspect = async () => {
    const trimmed = repoPath.trim();
    if (!trimmed) {
      return;
    }
    setInspecting(true);
    setInspectError("");
    setAskError("");
    setResult(null);
    try {
      const data = await inspectRepo(trimmed);
      setRepoInfo(data);
    } catch (error) {
      setRepoInfo(null);
      setInspectError(error.message);
    } finally {
      setInspecting(false);
    }
  };

  const handleAsk = async () => {
    if (!repoInfo || !query.trim()) {
      return;
    }
    setAsking(true);
    setAskError("");
    setResult(null);
    try {
      const data = await askAgent(repoInfo.repo_path, query.trim());
      setResult(data);
      if (data.model) {
        setModelName(data.model);
      }
    } catch (error) {
      setAskError(error.message);
    } finally {
      setAsking(false);
    }
  };

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <Box sx={{ minHeight: "100vh", display: "flex", flexDirection: "column" }}>
        <TopBar modelName={modelName} mode={mode} onToggleMode={handleToggleMode} />

        <Container maxWidth="xl" sx={{ py: 3, flexGrow: 1 }}>
          <Stack spacing={2.5}>
            {configError ? (
              <Alert severity="warning" sx={{ borderRadius: 2.5 }}>
                Backend API unreachable: {configError}. Start FastAPI on port 8000.
              </Alert>
            ) : null}

            <RepoBar
              repoPath={repoPath}
              onRepoPathChange={setRepoPath}
              onInspect={handleInspect}
              inspecting={inspecting}
              repoInfo={repoInfo}
              inspectError={inspectError}
            />

            <Box
              sx={{
                display: "grid",
                gridTemplateColumns: { xs: "1fr", lg: "1.15fr 0.85fr" },
                gap: 2.5,
                alignItems: "start",
              }}
            >
              <AnswerPanel
                query={query}
                onQueryChange={setQuery}
                onAsk={handleAsk}
                asking={asking}
                askError={askError}
                result={result}
                repoReady={Boolean(repoInfo)}
              />
              <TracePanel result={result} asking={asking} />
            </Box>
          </Stack>
        </Container>
      </Box>
    </ThemeProvider>
  );
}
