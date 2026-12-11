function applyTheme(theme) {
  const t = theme || localStorage.getItem("dark_nova_theme") || "dark";
  document.body.dataset.theme = t;
  document.documentElement.dataset.theme = t;
  const root = document.documentElement;
  if (t === "light") {
    root.style.setProperty("--bg", "#ffffff");
    root.style.setProperty("--text", "#1f1f1f");
    document.body.style.background = "#ffffff";
    document.body.style.color = "#1f1f1f";
  } else if (t === "auto") {
    const isDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    if (isDark) {
      document.body.style.background = "#000000";
      document.body.style.color = "#e3e3e3";
    } else {
      document.body.style.background = "#ffffff";
      document.body.style.color = "#1f1f1f";
    }
  } else {
    document.body.style.background = "#000000";
    document.body.style.color = "#e3e3e3";
  }
  localStorage.setItem("dark_nova_theme", t);
}

window.applyTheme = applyTheme;

document.addEventListener("DOMContentLoaded", () => {
  applyTheme();
  if (window.matchMedia) {
    window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
      if (localStorage.getItem("dark_nova_theme") === "auto") applyTheme("auto");
    });
  }
});
