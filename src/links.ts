/**
 * Solitary source for every outbound URL. The frozen "not installed" text in
 * docs/contract/openapi.yaml (section 4.5 of the plan) injects these values, so
 * changing one here changes the snapshot once and nowhere else.
 */
export const MACOS_DOWNLOAD_URL = "https://pptrunner.com/en/download.html";

export const WINDOWS_STORE_URL =
  "https://apps.microsoft.com/detail/9MZ9ZPHM79WZ";

export const STORE_LINKS = {
  macos: MACOS_DOWNLOAD_URL,
  windows: WINDOWS_STORE_URL,
} as const;
