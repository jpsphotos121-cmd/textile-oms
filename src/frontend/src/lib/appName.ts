// App name stored in localStorage so admin can change it without a rebuild
const KEY = "texagent_app_name";
const DEFAULT = "TEXAGENT";

export function getAppName(): string {
  return localStorage.getItem(KEY) || DEFAULT;
}

export function setAppName(name: string): void {
  const trimmed = name.trim();
  if (trimmed) {
    localStorage.setItem(KEY, trimmed);
  }
}

export function useAppNameSync(): string {
  // Simple synchronous read — components that need reactivity
  // should store the value in their own state after calling setAppName.
  return getAppName();
}
