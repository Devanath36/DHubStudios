const CONFIGURED_API_BASE = (import.meta.env.VITE_API_BASE_URL || '')
  .trim()
  .replace(/\/+$/, '');

export function resolveApiUrl(endpointPath: string): string {
  const normalizedPath = endpointPath.startsWith('/')
    ? endpointPath
    : `/${endpointPath}`;
  return CONFIGURED_API_BASE
    ? `${CONFIGURED_API_BASE}${normalizedPath}`
    : normalizedPath;
}
