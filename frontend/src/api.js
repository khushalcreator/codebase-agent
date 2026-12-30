const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || "http://localhost:8000"
).replace(/\/$/, "");

async function request(path, options = {}, timeoutMs = 45000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      headers: {
        "Content-Type": "application/json",
        ...(options.headers || {}),
      },
      signal: controller.signal,
      ...options,
    });
  } catch (error) {
    if (error.name === "AbortError") {
      throw new Error("Request timed out waiting for the backend server.");
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = data.detail || `Request failed with status ${response.status}`;
    throw new Error(message);
  }
  return data;
}

export function fetchConfig() {
  return request("/api/config", { method: "GET" }, 10000);
}

export function inspectRepo(repoPath) {
  return request(
    "/api/inspect",
    {
      method: "POST",
      body: JSON.stringify({ repo_path: repoPath }),
    },
    60000
  );
}

export function askAgent(repoPath, query, maxSteps = 6) {
  return request(
    "/api/ask",
    {
      method: "POST",
      body: JSON.stringify({
        repo_path: repoPath,
        query,
        max_steps: maxSteps,
      }),
    },
    120000
  );
}
