import { useEffect, useState } from "react";

const THEME_STORAGE_KEY = "kiosk_theme";

export type AppTheme = "dark" | "light";

function getInitialTheme(): AppTheme {
  // Modo oscuro deprecado temporalmente; forzamos claro.
  void window.localStorage.getItem(THEME_STORAGE_KEY);
  return "light";
}

export function useAppTheme() {
  const [theme, setTheme] = useState<AppTheme>(getInitialTheme);

  useEffect(() => {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  }, [theme]);

  return { theme, setTheme };
}
