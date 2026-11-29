import { AutoAzubiI18n } from "./i18n.js";

export const PopupOnboarding = {
  checkAndShow() {
    chrome.storage.local.get(["onboardingDone"], (res) => {
      if (res.onboardingDone) return;
      this._show();
    });
  },

  _show() {
    chrome.storage.local.get(["uiLang"], (res) => {
      const browserCode =
        (typeof navigator !== "undefined" && navigator.language && navigator.language.slice(0, 2).toLowerCase()) ||
        "en";
      const lang = res.uiLang || (["de", "fr", "ar", "en"].includes(browserCode) ? browserCode : "en");
      const strings = AutoAzubiI18n[lang] || AutoAzubiI18n.en || {};
      const getStr = (key, fallback) => strings[key] || fallback || key;

      const steps = [
        {
          target: "#navigation-btns",
          title: getStr("onboardingStep1Title", "Step 1 — Open a Portal"),
          desc: getStr(
            "onboardingStep1Desc",
            "Click any portal button to navigate to a job search site. Search for Ausbildung listings first."
          ),
          position: "bottom",
        },
        {
          target: ".limit-pill",
          title: getStr("onboardingStep2Title", "Step 2 — Set Your Limit"),
          desc: getStr(
            "onboardingStep2Desc",
            "Choose how many leads to extract. Click MAX to extract all available offers."
          ),
          position: "bottom",
        },
        {
          target: "#start-btn",
          title: getStr("onboardingStep3Title", "Step 3 — Start Extraction"),
          desc: getStr(
            "onboardingStep3Desc",
            "Hit Start and the extension will automatically extract company details, emails, and contact info."
          ),
          position: "top",
        },
      ];

      let currentStep = 0;

      const overlay = document.createElement("div");
      overlay.id = "onboarding-overlay";
      overlay.className = "onboarding-overlay";
      document.body.appendChild(overlay);

      const tooltip = document.createElement("div");
      tooltip.id = "onboarding-tooltip";
      tooltip.className = "onboarding-tooltip";
      document.body.appendChild(tooltip);

      function finishOnboarding() {
        document.querySelectorAll(".onboarding-highlight").forEach((el) => el.classList.remove("onboarding-highlight"));
        overlay.remove();
        tooltip.remove();
        chrome.storage.local.set({ onboardingDone: true });
      }

      function renderStep(idx) {
        const step = steps[idx];
        const targetEl = document.querySelector(step.target);
        if (!targetEl) {
          finishOnboarding();
          return;
        }

        document.querySelectorAll(".onboarding-highlight").forEach((el) => el.classList.remove("onboarding-highlight"));
        targetEl.classList.add("onboarding-highlight");

        const isLast = idx === steps.length - 1;
        tooltip.innerHTML = `
          <div class="onboarding-step-indicator">${idx + 1} / ${steps.length}</div>
          <h3 class="onboarding-title">${step.title}</h3>
          <p class="onboarding-desc">${step.desc}</p>
          <div class="onboarding-actions">
            <button class="onboarding-skip" id="onboarding-skip">${getStr("onboardingSkip", "Skip")}</button>
            <button class="onboarding-next" id="onboarding-next">${
              isLast ? getStr("onboardingGotIt", "Got it!") : getStr("onboardingNext", "Next →")
            }</button>
          </div>
        `;

        targetEl.scrollIntoView({ behavior: "smooth", block: "center" });

        requestAnimationFrame(() => {
          const rect = targetEl.getBoundingClientRect();
          const tooltipH = tooltip.offsetHeight;
          const tooltipW = tooltip.offsetWidth;
          const popupW = document.documentElement.clientWidth;
          const popupH = document.documentElement.clientHeight;

          let top;
          if (step.position === "bottom") {
            top = rect.bottom + 10;
            if (top + tooltipH > popupH - 10) {
              top = rect.top - tooltipH - 10;
            }
          } else {
            top = rect.top - tooltipH - 10;
            if (top < 10) {
              top = rect.bottom + 10;
            }
          }
          top = Math.max(10, Math.min(top, popupH - tooltipH - 10));

          const left = Math.max(10, Math.min((popupW - tooltipW) / 2, popupW - tooltipW - 10));
          tooltip.style.top = top + "px";
          tooltip.style.left = left + "px";
          tooltip.style.transform = "none";
        });

        document.getElementById("onboarding-skip").onclick = finishOnboarding;
        document.getElementById("onboarding-next").onclick = () => {
          currentStep++;
          if (currentStep >= steps.length) {
            finishOnboarding();
          } else {
            renderStep(currentStep);
          }
        };
      }

      setTimeout(() => renderStep(0), 300);
    });
  },
};

