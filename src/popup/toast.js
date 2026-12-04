import { createSvgIcon } from "../core/dom.js";

const _toastIconSpecs = {
  success: [
    ["path", { d: "M22 11.08V12a10 10 0 1 1-5.93-9.14" }],
    ["polyline", { points: "22 4 12 14.01 9 11.01" }],
  ],
  error: [
    ["circle", { cx: 12, cy: 12, r: 10 }],
    ["line", { x1: 15, y1: 9, x2: 9, y2: 15 }],
    ["line", { x1: 9, y1: 9, x2: 15, y2: 15 }],
  ],
  warning: [
    ["path", { d: "M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" }],
    ["line", { x1: 12, y1: 9, x2: 12, y2: 13 }],
    ["line", { x1: 12, y1: 17, x2: 12.01, y2: 17 }],
  ],
  info: [
    ["circle", { cx: 12, cy: 12, r: 10 }],
    ["line", { x1: 12, y1: 16, x2: 12, y2: 12 }],
    ["line", { x1: 12, y1: 8, x2: 12.01, y2: 8 }],
  ],
};

const MAX_VISIBLE_TOASTS = 3;

export function showToast(container, message, type = "info", duration = 4000) {
  if (!container) return;

  // Keep stacked notifications bounded inside the 400px popup
  while (container.children && container.children.length >= MAX_VISIBLE_TOASTS) {
    container.firstElementChild?.remove();
  }

  const toast = document.createElement("div");
  toast.className = `toast toast-${type}`;
  toast.setAttribute("role", type === "error" || type === "warning" ? "alert" : "status");

  const iconDiv = document.createElement("div");
  iconDiv.className = "toast-icon";
  iconDiv.appendChild(
    createSvgIcon({
      width: 16,
      height: 16,
      strokeWidth: 2.5,
      children: _toastIconSpecs[type] || _toastIconSpecs.info,
    })
  );

  const msgSpan = document.createElement("span");
  msgSpan.className = "toast-msg";
  msgSpan.textContent = message;

  const closeBtn = document.createElement("button");
  closeBtn.type = "button";
  closeBtn.className = "toast-close";
  closeBtn.textContent = "×";
  closeBtn.setAttribute("aria-label", "Dismiss");

  const progressDiv = document.createElement("div");
  progressDiv.className = "toast-progress";
  const progressBar = document.createElement("div");
  progressBar.className = "toast-progress-bar";
  progressDiv.appendChild(progressBar);

  toast.append(iconDiv, msgSpan, closeBtn, progressDiv);
  container.appendChild(toast);

  let dismissed = false;
  let remaining = duration;
  let startTs = Date.now();
  let hideTimer = null;

  const dismiss = () => {
    if (dismissed) return;
    dismissed = true;
    clearTimeout(hideTimer);
    toast.classList.remove("toast-show");
    toast.classList.add("toast-hide");
    setTimeout(() => toast.remove(), 250);
  };

  const startTimer = (ms) => {
    startTs = Date.now();
    clearTimeout(hideTimer);
    if (progressBar) {
      progressBar.style.transition = `width ${ms}ms linear`;
      requestAnimationFrame(() => (progressBar.style.width = "0%"));
    }
    hideTimer = setTimeout(dismiss, ms);
  };

  toast.addEventListener("mouseenter", () => {
    clearTimeout(hideTimer);
    remaining = Math.max(400, remaining - (Date.now() - startTs));
    if (progressBar) {
      const pct = Math.max(0, Math.min(100, (remaining / duration) * 100));
      progressBar.style.transition = "none";
      progressBar.style.width = `${pct}%`;
    }
  });

  toast.addEventListener("mouseleave", () => {
    if (!dismissed) startTimer(remaining);
  });

  closeBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    dismiss();
  });
  toast.addEventListener("click", dismiss);

  requestAnimationFrame(() => toast.classList.add("toast-show"));
  startTimer(duration);
}
