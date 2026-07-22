const TRANSIENT_UPLOAD_STATUSES = new Set([502, 503]);

function wait(delayMs: number) {
  return new Promise<void>((resolve) => window.setTimeout(resolve, delayMs));
}

async function waitForConnection() {
  if (navigator.onLine) return;
  await new Promise<void>((resolve) => {
    window.addEventListener("online", () => resolve(), { once: true });
  });
}

export async function fetchUploadWithRetry(
  input: RequestInfo | URL,
  init: RequestInit,
  attempts = 4,
) {
  let lastError: unknown;
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    if (init.signal?.aborted) throw new DOMException("Upload cancelled", "AbortError");
    await waitForConnection();
    try {
      const response = await fetch(input, init);
      if (!TRANSIENT_UPLOAD_STATUSES.has(response.status) || attempt === attempts - 1) {
        return response;
      }
    } catch (error) {
      lastError = error;
      if (attempt === attempts - 1) throw error;
    }
    await wait(Math.min(400 * 2 ** attempt, 2400));
  }
  throw lastError instanceof Error ? lastError : new Error("Upload failed after retrying.");
}
