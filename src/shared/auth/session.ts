// @ts-nocheck
import {
  apiFetch,
  getErrorMessage,
  getSessionToken,
  secureInit,
  setSessionToken,
} from "../api/client.ts";

let currentUser = null;
const listeners = new Set();

export function getCurrentUser() {
  return currentUser;
}

export function subscribeUser(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function setUser(user) {
  currentUser = user;
  for (const listener of listeners) listener(user);
}

function hasAuthBootstrap() {
  if (globalThis.window?.Telegram?.WebApp?.initData) return true;
  return Boolean(getSessionToken());
}

async function fetchMe() {
  return apiFetch("/me");
}

export async function bootstrapUser() {
  if (!hasAuthBootstrap()) {
    setUser(null);
    return null;
  }

  const tg = globalThis.window?.Telegram?.WebApp;
  const freshInitData = Boolean(
    tg?.initData &&
    tg.initDataUnsafe?.auth_date &&
    Date.now() / 1000 - Number(tg.initDataUnsafe.auth_date) < 300,
  );

  if (getSessionToken() && !freshInitData) {
    try {
      const user = await fetchMe();
      setUser(user);
      return user;
    } catch (error) {
      if (error?.status !== 401) throw error;
      setSessionToken(null);
    }
  }

  try {
    const token = await secureInit();
    if (!token) {
      setSessionToken(null);
      setUser(null);
      return null;
    }
    const user = await fetchMe();
    setUser(user);
    return user;
  } catch (error) {
    setSessionToken(null);
    setUser(null);
    throw error;
  }
}

export async function refreshUser() {
  if (!getSessionToken()) return null;
  try {
    const user = await fetchMe();
    setUser(user);
    return user;
  } catch (error) {
    throw new Error(getErrorMessage(error), { cause: error });
  }
}

export function accessKey(user) {
  if (!user) return "none";
  return `${user.id ?? ""}:${Boolean(user.can_upload)}:${Boolean(user.is_sudo)}`;
}

export function canView(tab, user = currentUser) {
  if (!user) return false;
  if (tab === "upload") return Boolean(user.can_upload || user.is_sudo);
  if (tab === "staff") return Boolean(user.is_sudo);
  return true;
}
