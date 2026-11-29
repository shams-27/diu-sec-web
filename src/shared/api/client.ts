export async function apiGet<T>(path: string): Promise<T> {
  return apiRequest<T>(path);
}

/** API failure carrying HTTP status plus the API's `{ error: { code, message } }` payload. */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

export async function apiRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const headers: Record<string, string> = {};
  if (init?.headers) {
    if (init.headers instanceof Headers) {
      init.headers.forEach((value, key) => { headers[key] = value; });
    } else if (Array.isArray(init.headers)) {
      for (const [key, value] of init.headers) headers[key] = value;
    } else {
      Object.assign(headers, init.headers);
    }
  }
  const hasBody = init?.body !== undefined && init?.body !== null;
  if (hasBody && !Object.keys(headers).some((key) => key.toLowerCase() === "content-type")) {
    headers["Content-Type"] = "application/json";
  }

  const response = await fetch(`${import.meta.env.VITE_API_URL ?? ""}${path}`, {
    ...init,
    credentials: "include",
    headers,
  });

  if (!response.ok) {
    let code = "HTTP_ERROR";
    let message = `API request failed: ${response.status} ${response.statusText}`;
    try {
      const body: unknown = await response.json();
      const error = (body as { error?: unknown } | null)?.error;
      if (error && typeof error === "object") {
        const record = error as { code?: unknown; message?: unknown };
        if (typeof record.code === "string" && record.code) code = record.code;
        if (typeof record.message === "string" && record.message) message = record.message;
      } else if (typeof error === "string" && error) {
        message = error;
      }
    } catch {
      // Non-JSON error body; keep the status-based message.
    }
    throw new ApiError(response.status, code, message);
  }

  return (await response.json()) as T;
}

export async function apiPost<T>(path: string, body: unknown): Promise<T> {
  return apiRequest<T>(path, { method: "POST", body: JSON.stringify(body) });
}
