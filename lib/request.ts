export async function request<T = { ok: boolean }>(
  url: string,
  method: string,
  data?: unknown,
) {
  const binary = data instanceof File;
  const res = await fetch(url, {
    method,
    headers: binary
      ? { "Content-Type": data.type || "application/octet-stream" }
      : { "Content-Type": "application/json" },
    body: binary ? data : data === undefined ? undefined : JSON.stringify(data),
  });
  const result = await res.json().catch(() => ({}));
  if (!res.ok)
    throw new Error(
      result.error || "The server could not complete this request.",
    );
  return result as T;
}
export function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Please try again.";
}
