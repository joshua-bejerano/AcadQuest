// Blocking, same-origin bootstrap before the module bundle or first paint.
(() => {
  let mode;
  try {
    mode = localStorage.getItem("aq.appearance");
  } catch {
    // Private browsing may disable storage.
  }
  document.documentElement.dataset.theme =
    mode === "light" || mode === "dark"
      ? mode
      : matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
})();
