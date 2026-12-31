const runtime = globalThis.window?.SEAL_CONFIG ?? {};

export const config = {
  API_PREFIX: runtime.API_PREFIX ?? "v1_7b82",
  API_BASE: runtime.API_BASE ?? "",
  TIMEOUT_MS: runtime.TIMEOUT_MS ?? 8000,
};

const API_BASE_URL = config.API_BASE
  ? `${config.API_BASE.replace(/\/$/, "")}/api/${config.API_PREFIX}`
  : `/api/${config.API_PREFIX}`;

const TOKEN_KEY = "auth_token";
let sessionToken = getStoredToken();

function getStoredToken() {
  try {
    return globalThis.sessionStorage?.getItem(TOKEN_KEY) ?? null;
  } catch {
    return null;
  }
}

export function getSessionToken() {
  return sessionToken;
}

export function setSessionToken(token) {
  sessionToken = token;
  try {
    if (token) globalThis.sessionStorage?.setItem(TOKEN_KEY, token);
    else globalThis.sessionStorage?.removeItem(TOKEN_KEY);
  } catch {
    // Storage can be unavailable in private WebViews; in-memory token still works.
  }
}

export class ApiError extends Error {
  constructor(init) {
    super(init.message, { cause: init.cause });
    this.name = "ApiError";
    this.status = init.status;
    this.code = init.code ?? "request_failed";
    this.requestId = init.requestId;
    this.details = init.details;
    this.retryable = init.retryable ?? false;
  }
}

export function getErrorMessage(error) {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error && error.message) return error.message;
  if (typeof error === "string" && error.trim()) return error;
  return "Something went wrong. Please try again.";
}

export function invalidateQueries(endpoints) {
  const detail = Array.from(new Set(endpoints));
  globalThis.window?.dispatchEvent?.(
    new CustomEvent("query-invalidate", { detail }),
  );
}

function isRecord(value) {
  return typeof value === "object" && value !== null;
}

function readString(value) {
  return typeof value === "string" && value.trim() ? value : undefined;
}

function mergeHeaders(headers) {
  const merged = { "Content-Type": "application/json" };
  if (!headers) return merged;
  new Headers(headers).forEach((value, key) => {
    if (key.toLowerCase() === "content-type") delete merged["Content-Type"];
    merged[key] = value;
  });
  return merged;
}

function requestIdFrom(response) {
  return response.headers.get("X-Request-ID") ?? undefined;
}

function isRetriableStatus(status) {
  return status === 408 || status >= 500;
}

function isIdempotent(options) {
  const method = (options.method ?? "GET").toUpperCase();
  return method === "GET" || method === "HEAD" || method === "OPTIONS";
}

function buildSignal(externalSignal, timeoutMs = config.TIMEOUT_MS) {
  const deadline = AbortSignal.timeout(timeoutMs);
  return externalSignal
    ? AbortSignal.any([externalSignal, deadline])
    : deadline;
}

async function parseBody(response) {
  if (response.status === 204) return null;
  const text = await response.text();
  if (!text) return null;
  if (!response.headers.get("content-type")?.includes("application/json"))
    return text;
  try {
    return JSON.parse(text);
  } catch (cause) {
    throw new ApiError({
      message: "Invalid JSON response from server.",
      status: response.status,
      code: "invalid_json",
      requestId: requestIdFrom(response),
      retryable: isRetriableStatus(response.status),
      cause,
    });
  }
}

function buildApiError(response, payload) {
  const status = response.status;
  let message = response.statusText || `API error: ${status}`;
  let code = status === 401 ? "unauthorized" : "request_failed";
  let requestId = requestIdFrom(response);
  let details;

  if (isRecord(payload)) {
    const error = payload.error;
    const detail = payload.detail;
    if (isRecord(error)) {
      message = readString(error.message) ?? message;
      code = readString(error.code) ?? code;
      requestId = readString(error.request_id) ?? requestId;
      details = error.details;
    }
    message = readString(detail) ?? readString(payload.message) ?? message;
    if (details === undefined && detail !== message) details = detail;
  } else {
    message = readString(payload) ?? message;
  }

  return new ApiError({
    message,
    status,
    code,
    requestId,
    details,
    retryable: isRetriableStatus(status),
  });
}

function normalizeError(error, endpoint, options) {
  if (error instanceof ApiError) return error;
  if (error instanceof DOMException && error.name === "TimeoutError") {
    return new ApiError({
      message: "Request timed out. Please try again.",
      code: "timeout",
      retryable: isIdempotent(options),
      cause: error,
    });
  }
  if (error instanceof DOMException && error.name === "AbortError") {
    return new ApiError({
      message: "Request cancelled.",
      code: "cancelled",
      cause: error,
    });
  }
  if (error instanceof TypeError) {
    return new ApiError({
      message:
        "Network connection failed. Check your connection and try again.",
      code: "network_error",
      retryable: isIdempotent(options),
      cause: error,
    });
  }
  if (error instanceof Error) {
    return new ApiError({
      message: error.message || `Request failed for ${endpoint}.`,
      code: "request_failed",
      cause: error,
    });
  }
  return new ApiError({
    message: `Request failed for ${endpoint}.`,
    code: "request_failed",
    details: error,
  });
}

function retryDelay(retriesLeft) {
  return 250 * (3 - Math.min(retriesLeft, 2));
}

let refreshPromise = null;

export async function secureInit() {
  const initData = globalThis.window?.Telegram?.WebApp?.initData ?? null;
  const token = getSessionToken();
  if (!initData && !token) return null;
  const response = await fetch(`${API_BASE_URL}/secure_init`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ initData, token }),
    signal: AbortSignal.timeout(config.TIMEOUT_MS),
  });
  const data = await parseBody(response);
  if (!response.ok) throw buildApiError(response, data);
  if (isRecord(data) && typeof data.token === "string") {
    setSessionToken(data.token);
    return data.token;
  }
  return null;
}

async function refreshOnce() {
  if (!refreshPromise) {
    refreshPromise = secureInit().finally(() => {
      refreshPromise = null;
    });
  }
  return refreshPromise;
}

export async function apiFetch(endpoint, options = {}, retries = 2) {
  const headers = mergeHeaders(options.headers);
  const currentToken = getSessionToken();
  if (currentToken) headers.Authorization = `Bearer ${currentToken}`;

  try {
    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      ...options,
      headers,
      signal: buildSignal(options.signal, options.timeoutMs),
    });
    const payload = await parseBody(response);

    if (response.status === 401) {
      const newToken = retries > 0 ? await refreshOnce() : null;
      if (newToken) return apiFetch(endpoint, options, retries - 1);
      setSessionToken(null);
      throw new ApiError({
        message: "Session expired. Please reopen the app.",
        status: 401,
        code: "session_expired",
        requestId: requestIdFrom(response),
      });
    }

    if (!response.ok) throw buildApiError(response, payload);
    return payload;
  } catch (error) {
    const normalized = normalizeError(error, endpoint, options);
    if (retries > 0 && normalized.retryable && isIdempotent(options)) {
      await new Promise((resolve) =>
        globalThis.setTimeout(resolve, retryDelay(retries)),
      );
      return apiFetch(endpoint, options, retries - 1);
    }
    throw normalized;
  }
}
