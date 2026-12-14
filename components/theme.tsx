"use client";
import { Moon, Sun } from "lucide-react";
export function ThemeButton() {
  function toggle() {
    const root = document.documentElement;
    const dark =
      root.dataset.theme === "dark" ||
      (!root.dataset.theme &&
        window.matchMedia("(prefers-color-scheme: dark)").matches);
    const theme = dark ? "light" : "dark";
    root.dataset.theme = theme;
    try {
      localStorage.setItem("onebite-theme", theme);
    } catch {}
  }
  return (
    <button
      type="button"
      className="theme-switch"
      onClick={toggle}
      aria-label="Switch light or dark theme"
    >
      <Moon className="moon" size={18} />
      <Sun className="sun" size={18} />
    </button>
  );
}
