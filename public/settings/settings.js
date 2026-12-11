const rows = document.querySelectorAll(".settings-row");
const panels = document.querySelectorAll(".settings-panel");

function closeAllPanels() {
  panels.forEach(p => p.classList.remove("open"));
}

function openPanel(name) {
  closeAllPanels();
  const panel = document.querySelector('[data-panel="' + name + '"]');
  if (panel) {
    panel.classList.add("open");
    panel.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }
}

rows.forEach(row => {
  row.addEventListener("click", () => {
    // If it's About, go to about page
    if (row.id === "aboutBtn" || row.dataset.open === "about") {
      window.location.href = "about.html";
      return;
    }
    openPanel(row.dataset.open);
  });
});

document.querySelectorAll(".close-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    btn.closest(".settings-panel").classList.remove("open");
  });
});

// Helper to avoid crash if .check missing
function setActive(list, activeBtn) {
  list.forEach(b => {
    b.classList.remove("active");
    const c = b.querySelector(".check");
    if (c) c.textContent = "";
  });
  activeBtn.classList.add("active");
  const c = activeBtn.querySelector(".check");
  if (c) c.textContent = "✓";
}

document.querySelectorAll("[data-voice]").forEach(btn => {
  btn.addEventListener("click", () => {
    setActive(document.querySelectorAll("[data-voice]"), btn);
    localStorage.setItem("dark_nova_voice", btn.dataset.voice);
    if (window.playVoicePreview) window.playVoicePreview(btn.dataset.voice);
  });
});

document.querySelectorAll("[data-speed]").forEach(btn => {
  btn.addEventListener("click", () => {
    setActive(document.querySelectorAll("[data-speed]"), btn);
    localStorage.setItem("dark_nova_rate", btn.dataset.speed);
  });
});

document.querySelectorAll("[data-theme]").forEach(btn => {
  btn.addEventListener("click", () => {
    setActive(document.querySelectorAll("[data-theme]"), btn);
    localStorage.setItem("dark_nova_theme", btn.dataset.theme);
    if (window.applyTheme) window.applyTheme(btn.dataset.theme);
  });
});

document.querySelectorAll("[data-model]").forEach(btn => {
  btn.addEventListener("click", () => {
    setActive(document.querySelectorAll("[data-model]"), btn);
    localStorage.setItem("dark_nova_model", btn.dataset.model);
  });
});

document.querySelectorAll("[data-lang]").forEach(btn => {
  btn.addEventListener("click", () => {
    setActive(document.querySelectorAll("[data-lang]"), btn);
    localStorage.setItem("dark_nova_lang", btn.dataset.lang);
  });
});

const autoSpeakSwitch = document.getElementById("autoSpeakSwitch");
if (autoSpeakSwitch) {
  if (localStorage.getItem("dark_nova_auto_speak") === "on") autoSpeakSwitch.classList.add("on");
  autoSpeakSwitch.addEventListener("click", () => {
    const isOn = autoSpeakSwitch.classList.toggle("on");
    localStorage.setItem("dark_nova_auto_speak", isOn ? "on" : "off");
  });
}

// Clear History - NO confirm/alert, nice popup
const clearBtn = document.getElementById("clearHistoryBtn");
if (clearBtn) {
  clearBtn.addEventListener("click", () => {
    const div = document.createElement("div");
    div.style.cssText = "position:fixed;inset:0;background:rgba(0,0,0,.7);display:flex;align-items:flex-end;justify-content:center;z-index:100";
    div.innerHTML = `<div style="background:#212121;width:100%;max-width:500px;border-radius:24px 24px 0 0;padding:24px 20px 32px">
      <h3 style="font-size:18px;margin-bottom:8px">Clear all history?</h3>
      <p style="font-size:14px;color:#d1d1d1;line-height:1.5">This cannot be undone.</p>
      <button id="yesClear" style="width:100%;padding:13px;border-radius:999px;background:#ff4444;color:white;font-weight:600;margin-top:20px">Yes, Clear</button>
      <button id="noClear" style="width:100%;padding:13px;border-radius:999px;background:#2f2f2f;color:white;margin-top:8px">Cancel</button>
    </div>`;
    document.body.appendChild(div);
    document.getElementById("noClear").onclick = () => div.remove();
    div.onclick = (e) => { if (e.target === div) div.remove(); };
    document.getElementById("yesClear").onclick = () => {
      localStorage.removeItem("dark_nova_chats");
      div.remove();
    };
  });
}


function restore(key, attr, defaultVal) {
  const saved = localStorage.getItem(key) || defaultVal;
  document.querySelectorAll("[" + attr + "]").forEach(b => {
    if (b.dataset[attr.replace("data-", "")] === saved) {
      b.classList.add("active");
      const c = b.querySelector(".check");
      if (c) c.textContent = "✓";
    }
  });
}
restore("dark_nova_voice", "data-voice", "Bixby");
restore("dark_nova_rate", "data-speed", "1");
restore("dark_nova_theme", "data-theme", "dark");
restore("dark_nova_model", "data-model", "gemini");
restore("dark_nova_lang", "data-lang", "en");
