(() => {
  const loader = document.getElementById("appLoader");
  if (!loader) return;

  let showTimer = window.setTimeout(() => loader.classList.add("is-visible"), 120);
  let hideTimer;
  const hide = () => {
    window.clearTimeout(showTimer);
    loader.classList.remove("is-visible");
    window.clearTimeout(hideTimer);
    hideTimer = window.setTimeout(() => loader.remove(), 180);
  };

  window.addEventListener("load", hide, { once: true });
  const frame = document.querySelector("iframe");
  if (frame) frame.addEventListener("load", hide, { once: true });
  hideTimer = window.setTimeout(hide, 10000);
  if (document.readyState === "complete") hide();
})();
