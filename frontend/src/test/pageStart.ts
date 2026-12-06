import indexHtml from "../../index.html?raw";

/** Run the inline script that index.html runs before the page draws: it applies the saved mode. */
export function runPageStartScript() {
  const script = indexHtml.match(/<script>([\s\S]*?)<\/script>/);
  if (!script) throw new Error("index.html has no inline script");
  new Function(script[1])();
}

/** Back to a fresh browser: nothing saved, light mode. */
export function resetTheme() {
  localStorage.clear();
  document.documentElement.removeAttribute("data-theme");
}
