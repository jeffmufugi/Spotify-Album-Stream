import { useSyncExternalStore } from "react";

// Putting the site on a home screen or dock, where it opens full screen with its own icon (see
// public/manifest.webmanifest). Chrome and Edge offer a prompt, which can come before the page is
// drawn, so main.jsx loads this first. Other browsers only have a menu item, so visitors get its steps.
const agent = navigator.userAgent;
const isApple = /iPhone|iPad|iPod/.test(agent) || (/Macintosh/.test(agent) && navigator.maxTouchPoints > 1); // iPads say they're Macs
const isInApp = /Instagram|FBAN|FBAV|FB_IAB|TikTok|musical_ly|Snapchat|Line\//.test(agent); // Browsers inside apps can't add it
const isMacSafari = !isApple && /Macintosh/.test(agent) && /Version\/(1[7-9]|[2-9]\d)/.test(agent) && /Safari/.test(agent) && !/Chrome|Chromium/.test(agent);

const opened = matchMedia("(display-mode: standalone)");
const isInstalled = () => opened.matches || navigator.standalone === true || /EuphoniaApp/.test(agent); // The iPhone app in ios/

let offer = null; // The browser's prompt, which works once
let isDone = false; // They just added it
const listeners = new Set();
const tell = () => listeners.forEach((listener) => listener());
window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault(); // The site's own button opens it instead
  offer = event;
  isDone = false; // Browsers only offer it when it isn't installed
  tell();
});
window.addEventListener("appinstalled", () => {
  offer = null;
  isDone = true;
  tell();
});
opened.addEventListener?.("change", tell);

// How this visitor can add it: "prompt", the steps to show, or null when they can't or already did.
const getWay = () => {
  if (isInstalled() || isDone) return null;
  if (offer) return "prompt";
  if (isApple) return isInApp ? "in-app" : "apple";
  if (/Android/.test(agent)) return isInApp ? "in-app" : "android";
  return isMacSafari ? "mac" : null;
};
const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
export const useInstallWay = () => useSyncExternalStore(subscribe, getWay);

export const askToInstall = async () => {
  const event = offer;
  if (!event) return;
  offer = null;
  try {
    await event.prompt();
    await event.userChoice;
  } catch {
    // It was already used: the steps or nothing show instead
  }
  tell();
};
