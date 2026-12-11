const DARK_NOVA_VOICES = [
  { id: "Bixby", label: "Bixby", desc: "Samsung style - smooth and calm" },
  { id: "Siri", label: "Siri", desc: "Apple style - clear and soft" },
  { id: "Alexa", label: "Alexa", desc: "Amazon style - friendly and warm" },
  { id: "Google", label: "Google", desc: "Google Assistant style - smart and natural" },
  { id: "Jarvis", label: "Jarvis", desc: "Iron Man style - deep and cool" },
  { id: "Nova", label: "Nova", desc: "Dark Nova original - young and fast" },
  { id: "Luna", label: "Luna", desc: "Soft female - calm and sweet" },
  { id: "Aria", label: "Aria", desc: "Trending TikTok voice - clear" },
  { id: "Echo", label: "Echo", desc: "Deep male - strong and bold" },
  { id: "Zara", label: "Zara", desc: "Trending AI voice - fun and lively" },
  { id: "Male", label: "Male", desc: "Classic male voice" },
  { id: "Female", label: "Female", desc: "Classic female voice" }
];

function getVoiceById(id) {
  const voices = speechSynthesis.getVoices();
  if (!voices.length) return null;
  const map = {
    "Bixby": ["zira", "jenny", "aria"],
    "Siri": ["samantha", "siri", "ava"],
    "Alexa": ["zira", "aria", "jenny"],
    "Google": ["google us english", "aria", "jenny"],
    "Jarvis": ["david", "daniel", "guy"],
    "Nova": ["aria", "jenny", "zira"],
    "Luna": ["samantha", "aria", "zira"],
    "Aria": ["aria", "jenny", "samantha"],
    "Echo": ["david", "guy", "daniel"],
    "Zara": ["zira", "jenny", "aria"],
    "Male": ["david", "daniel", "guy"],
    "Female": ["zira", "samantha", "aria"]
  };
  const keys = map[id] || ["aria"];
  for (const k of keys) {
    const found = voices.find(v => v.name.toLowerCase().includes(k));
    if (found) return found;
  }
  const en = voices.find(v => v.lang && v.lang.startsWith("en"));
  return en || voices[0];
}

function playVoicePreview(voiceId) {
  try {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance("Hello, I am Dark Nova. This is " + voiceId + " voice.");
    const pick = getVoiceById(voiceId);
    if (pick) u.voice = pick;
    u.rate = parseFloat(localStorage.getItem("dark_nova_rate") || "1");
    if (voiceId === "Siri" || voiceId === "Luna") u.pitch = 1.1;
    if (voiceId === "Jarvis" || voiceId === "Echo" || voiceId === "Male") u.pitch = 0.7;
    if (voiceId === "Zara" || voiceId === "Aria") u.pitch = 1.2;
    if (voiceId === "Bixby" || voiceId === "Nova") u.pitch = 1;
    u.volume = 1;
    speechSynthesis.speak(u);
  } catch {}
}

function speakWithVoice(text, voiceId) {
  try {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    const pick = getVoiceById(voiceId || localStorage.getItem("dark_nova_voice") || "Bixby");
    if (pick) u.voice = pick;
    u.rate = parseFloat(localStorage.getItem("dark_nova_rate") || "1");
    u.volume = 1;
    speechSynthesis.speak(u);
  } catch {}
}

window.DARK_NOVA_VOICES = DARK_NOVA_VOICES;
window.playVoicePreview = playVoicePreview;
window.speakWithVoice = speakWithVoice;
window.getVoiceById = getVoiceById;

if (typeof document !== "undefined") {
  document.addEventListener("DOMContentLoaded", () => {
    const list = document.getElementById("voiceList");
    if (!list) return;
    const saved = localStorage.getItem("dark_nova_voice") || "Bixby";
    list.innerHTML = "";
    DARK_NOVA_VOICES.forEach(v => {
      const btn = document.createElement("button");
      btn.className = "option-btn" + (v.id === saved ? " active" : "");
      btn.dataset.voice = v.id;
      btn.innerHTML = "<span><b>" + v.label + "</b><br><small>" + v.desc + "</small></span><span class='check'>" + (v.id === saved ? "✓" : "") + "</span>";
      btn.addEventListener("click", () => {
        document.querySelectorAll("#voiceList .option-btn").forEach(b => {
          b.classList.remove("active");
          const c = b.querySelector(".check");
          if (c) c.textContent = "";
        });
        btn.classList.add("active");
        const c = btn.querySelector(".check");
        if (c) c.textContent = "✓";
        localStorage.setItem("dark_nova_voice", v.id);
        playVoicePreview(v.id);
      });
      list.appendChild(btn);
    });
  });
                              }
