import { getIdentity } from "@/lib/bff/client";

const fallback = "/cabinet/admin/dashboard";

function storageKey() {
  return "cpm:studio-return:" + getIdentity()?.context_revision;
}

// Only Next's same-tab navigation records a return address.
export function rememberStudioOrigin() {
  try {
    const { pathname, search, hash } = window.location;
    sessionStorage.setItem(storageKey(), pathname + search + hash);
  } catch {
    // Storage can be unavailable in private windows.
  }
}

export function studioReturnHref() {
  try {
    const url = new URL(sessionStorage.getItem(storageKey()) || fallback, window.location.origin);
    if (url.origin === window.location.origin && /^\/cabinet\/admin\/(?!ai-studio(?:\/|$))[^/]+/.test(url.pathname)) {
      return url.pathname + url.search + url.hash;
    }
  } catch {
    // A direct visit always has a safe destination.
  }
  return fallback;
}
