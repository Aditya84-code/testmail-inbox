/** localStorage key for the theme preference. */
export const THEME_STORAGE_KEY = "theme";

/**
 * Runs as a blocking inline script in <head>, before first paint: resolves the stored
 * preference ("light" | "dark", anything else means "system") and sets
 * html[data-theme]. Keep it tiny, dependency-free ES5, and in step with readPreference().
 */
export const THEME_SCRIPT = `(function(){var d=document.documentElement,t="dark";try{var p=localStorage.getItem(${JSON.stringify(
  THEME_STORAGE_KEY,
)});t=p==="light"||p==="dark"?p:matchMedia("(prefers-color-scheme: light)").matches?"light":"dark"}catch(e){}d.setAttribute("data-theme",t)})()`;
