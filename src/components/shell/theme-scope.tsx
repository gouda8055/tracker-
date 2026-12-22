"use client";

import { useEffect } from "react";
import { THEME_KEY } from "./theme-toggle";

/**
 * The sign-in page keeps its own dark look (with a light switch). It renders this, which
 * puts "signin" (+ "dark" unless this device chose light) on <html>, and takes them off
 * again when you leave, so the apps always show the periwinkle look.
 */
export function SignInTheme() {
  useEffect(() => {
    const c = document.documentElement.classList;
    c.add("signin");
    let light = false;
    try {
      light = localStorage.getItem(THEME_KEY) === "light";
    } catch {}
    c.toggle("dark", !light);
    return () => {
      c.remove("signin", "dark");
    };
  }, []);
  return null;
}
