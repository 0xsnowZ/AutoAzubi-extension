import { AutoAzubiI18n } from "./i18n.js";

export const PopupOnboarding = {
  checkAndShow() {
    chrome.storage.local.get(["onboardingDone"], (res) => {
      if (res.onboardingDone) return;
      this.show(300);
    });
  },

  show(delayMs = 0) {
    chrome.storage.local.get(["uiLang"], (res) => {
      const browserCode =
        (typeof navigator !== "undefined" && navigator.language && navigator.language.slice(0, 2).toLowerCase()) ||
        "en";
      const lang = res.uiLang || (["de", "fr", "ar", "en"].includes(browserCode) ? browserCode : "en");
      const strings = AutoAzubiI18n[lang] || AutoAzubiI18n.en || {};
      const getStr = (key, fallback) => strings[key] || fallback || key;

      const steps = [
        {
          tabId: "tab-jobs",
          target: "#navigation-btns",
          title: getStr("onboardingStep1Title", "Step 1 — Open a Portal"),
          desc: getStr(
            "onboardingStep1Desc",
            "Click any portal button to navigate to a job search site. Search for Ausbildung listings first."
          ),
          position: "bottom",
        },
        {
          tabId: "tab-jobs",
          target: ".limit-pill",
          title: getStr("onboardingStep2Title", "Step 2 — Set Your Limit"),
          desc: getStr(
            "onboardingStep2Desc",
            "Choose how many leads to extract. Click MAX to extract all available offers."
          ),
          position: "bottom",
        },
        {
          tabId: "tab-jobs",
          target: "#start-btn",
          title: getStr("onboardingStep3Title", "Step 3 — Start Extraction"),
          desc: getStr(
            "onboardingStep3Desc",
            "Hit Start and the extension will automatically extract company details, emails, and contact info."
          ),
          position: "top",
        },
        {
          tabId: "tab-jobs",
          target: "#tab-gmaps",
          title: getStr("onboardingStep4Title", "Step 4 — Maps & Multi-City Queue"),
          desc: getStr(
            "onboardingStep4Desc",
            "Switch to Google Maps anytime to queue industries across multiple cities and extract business leads automatically."
          ),
          position: "bottom",
        },
      ];

      document.getElementById("onboarding-overlay")?.remove();
      document.getElementById("onboarding-tooltip")?.remove();

      const previouslyFocused = document.activeElement;
      let currentStep = 0;

      const overlay = document.createElement("div");
      overlay.id = "onboarding-overlay";
      overlay.className = "onboarding-overlay";
      document.body.appendChild(overlay);

      const tooltip = document.createElement("div");
      tooltip.id = "onboarding-tooltip";
      tooltip.className = "onboarding-tooltip";
      tooltip.setAttribute("role", "dialog");
      tooltip.setAttribute("aria-modal", "true");
      document.body.appendChild(tooltip);

      function handleKeyDown(e) {
        if (e.key === "Escape") {
          e.preventDefault();
          finishOnboarding();
        }
      }
      document.addEventListener("keydown", handleKeyDown);

      function finishOnboarding() {
        document.removeEventListener("keydown", handleKeyDown);
        document.querySelectorAll(".onboarding-highlight").forEach((el) => el.classList.remove("onboarding-highlight"));
        overlay.remove();
        tooltip.remove();
        chrome.storage.local.set({ onboardingDone: true });
        if (previouslyFocused && typeof previouslyFocused.focus === "function") {
          previouslyFocused.focus();
        }
      }

      function renderStep(idx) {
        const step = steps[idx];
        if (step.tabId) {
          document.getElementById(step.tabId)?.click();
        }
        const targetEl = document.querySelector(step.target);
        if (!targetEl) {
          finishOnboarding();
          return;
        }

        document.querySelectorAll(".onboarding-highlight").forEach((el) => el.classList.remove("onboarding-highlight"));
        targetEl.classList.add("onboarding-highlight");

        const isLast = idx === steps.length - 1;
        const indicator = document.createElement("div");
        indicator.className = "onboarding-step-indicator";
        indicator.textContent = `${idx + 1} / ${steps.length}`;

        const titleEl = document.createElement("h3");
        titleEl.className = "onboarding-title";
        titleEl.textContent = step.title;

        const descEl = document.createElement("p");
        descEl.className = "onboarding-desc";
        descEl.textContent = step.desc;

        const actionsDiv = document.createElement("div");
        actionsDiv.className = "onboarding-actions";
        const skipBtn = document.createElement("button");
        skipBtn.type = "button";
        skipBtn.className = "onboarding-skip";
        skipBtn.id = "onboarding-skip";
        skipBtn.textContent = getStr("onboardingSkip", "Skip");
        const nextBtn = document.createElement("button");
        nextBtn.type = "button";
        nextBtn.className = "onboarding-next";
        nextBtn.id = "onboarding-next";
        nextBtn.textContent = isLast ? getStr("onboardingGotIt", "Got it!") : getStr("onboardingNext", "Next →");
        actionsDiv.append(skipBtn, nextBtn);

        tooltip.replaceChildren(indicator, titleEl, descEl, actionsDiv);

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
          nextBtn.focus();
        });

        skipBtn.onclick = finishOnboarding;
        nextBtn.onclick = () => {
          currentStep++;
          if (currentStep >= steps.length) {
            finishOnboarding();
          } else {
            renderStep(currentStep);
          }
        };
      }

      if (delayMs > 0) setTimeout(() => renderStep(0), delayMs);
      else renderStep(0);
    });
  },
};
