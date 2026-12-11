let currentChat = null;
let currentModel = localStorage.getItem("dark_nova_model") || "gemini";
let isGenerating = false;
let abortCtrl = null;
let longPressTimer = null;
let editingIndex = -1;
let liveRec = null;

const sidebar = document.getElementById("sidebar");
const sidebarOverlay = document.getElementById("sidebarOverlay");
const historyList = document.getElementById("historyList");
const searchHistory = document.getElementById("searchHistory");
const welcomeScreen = document.getElementById("welcomeScreen");
const messagesEl = document.getElementById("messages");
const chatArea = document.getElementById("chatArea");
const userInput = document.getElementById("userInput");
const sendBtn = document.getElementById("sendBtn");
const voiceBtn = document.getElementById("voiceBtn");
const micBtn = document.getElementById("micBtn");
const modelBtn = document.getElementById("modelBtn");
const modelMenu = document.getElementById("modelMenu");
const currentModelEl = document.getElementById("currentModel");
const searchingBar = document.getElementById("searchingBar");
const liveScreen = document.getElementById("liveScreen");
const liveText = document.getElementById("liveText");
const editMenu = document.getElementById("editMenu");

function smoothScroll() {
  chatArea.scrollTo({ top: chatArea.scrollHeight, behavior: "smooth" });
}

function isNewsQuestion(text) {
  const t = text.toLowerCase();
  return ["today", "now", "latest", "news", "current", "2026", "who won", "price", "weather", "what happened", "recent", "live"].some(w => t.includes(w));
}

function speakBixby(text) {
  const voiceId = localStorage.getItem("dark_nova_voice") || "Bixby";
  if (window.speakWithVoice) {
    window.speakWithVoice(text, voiceId);
    return;
  }
  try {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    const voices = speechSynthesis.getVoices();
    const rate = parseFloat(localStorage.getItem("dark_nova_rate") || "1");
    let pick = null;
    if (voiceId === "Siri") pick = voices.find(v => v.name.toLowerCase().includes("samantha")) || voices.find(v => v.lang && v.lang.startsWith("en-US"));
    if (voiceId === "Bixby") pick = voices.find(v => v.name.toLowerCase().includes("zira")) || voices.find(v => v.lang && v.lang.startsWith("en"));
    if (voiceId === "Alexa" || voiceId === "Google") pick = voices.find(v => v.name.toLowerCase().includes("aria")) || voices.find(v => v.lang && v.lang.startsWith("en"));
    if (voiceId === "Jarvis" || voiceId === "Echo" || voiceId === "Male") pick = voices.find(v => v.name.toLowerCase().includes("david")) || voices.find(v => v.name.toLowerCase().includes("daniel"));
    if (voiceId === "Luna" || voiceId === "Zara" || voiceId === "Female") pick = voices.find(v => v.name.toLowerCase().includes("zira")) || voices.find(v => v.name.toLowerCase().includes("samantha"));
    if (!pick) pick = voices.find(v => v.lang && v.lang.startsWith("en")) || voices[0];
    if (pick) u.voice = pick;
    u.rate = rate;
    u.pitch = voiceId === "Siri" ? 1.1 : voiceId === "Male" ? 0.8 : 1;
    u.volume = 1;
    speechSynthesis.speak(u);
  } catch {}
}

function closeSidebar() {
  sidebar.classList.remove("open");
  sidebarOverlay.classList.add("hidden");
}

function openSidebar() {
  sidebar.classList.add("open");
  sidebarOverlay.classList.remove("hidden");
}

function renderHistory(filter) {
  const list = filter !== undefined ? searchChats(filter) : getAllChats();
  historyList.innerHTML = "";
  list.forEach(c => {
    const b = document.createElement("button");
    b.className = "history-item" + (currentChat && currentChat.id === c.id ? " active" : "");
    const s = document.createElement("span");
    s.textContent = c.title;
    const d = document.createElement("span");
    d.className = "del";
    d.textContent = "×";
    d.addEventListener("click", (e) => {
      e.stopPropagation();
      deleteChat(c.id);
      if (currentChat && currentChat.id === c.id) startNewChat();
      renderHistory(searchHistory.value);
    });
    b.appendChild(s);
    b.appendChild(d);
    b.addEventListener("click", () => loadChat(c.id));
    historyList.appendChild(b);
  });
}

function loadChat(id) {
  const c = getChat(id);
  if (!c) return;
  currentChat = c;
  messagesEl.innerHTML = "";
  welcomeScreen.classList.add("hidden");
  c.messages.forEach((m, idx) => {
    const bubble = addMessageToUI(m.role, m.text, idx);
    if (m.role === "ai" && bubble.parentElement) bubble.parentElement.classList.add("finished");
  });
  renderHistory(searchHistory.value);
  closeSidebar();
  smoothScroll();
}

function startNewChat() {
  currentChat = null;
  editingIndex = -1;
  messagesEl.innerHTML = "";
  welcomeScreen.classList.remove("hidden");
  renderHistory(searchHistory.value);
  closeSidebar();
  userInput.focus();
}

function showEditMenu(x, y, idx, text) {
  editingIndex = idx;
  editMenu.classList.remove("hidden");
  editMenu.style.left = "50%";
  document.getElementById("editBtn").onclick = () => {
    editMenu.classList.add("hidden");
    userInput.value = text;
    userInput.focus();
    updateInputButtons();
    userInput.style.height = "auto";
    userInput.style.height = Math.min(userInput.scrollHeight, 140) + "px";
  };
  document.getElementById("copyMsgBtn").onclick = () => {
    navigator.clipboard.writeText(text);
    editMenu.classList.add("hidden");
  };
  document.getElementById("deleteMsgBtn").onclick = () => {
    if (!currentChat) return;
    currentChat.messages.splice(idx, 1);
    updateChat(currentChat);
    loadChat(currentChat.id);
    editMenu.classList.add("hidden");
  };
}

function addMessageToUI(role, text, idx) {
  const wrap = document.createElement("div");
  wrap.className = "msg " + (role === "user" ? "user" : "ai");
  const bubble = document.createElement("div");
  bubble.className = "bubble";
  bubble.textContent = text;
  if (role === "user") {
    bubble.addEventListener("mousedown", () => {
      longPressTimer = setTimeout(() => showEditMenu(0, 0, idx, text), 500);
    });
    bubble.addEventListener("mouseup", () => clearTimeout(longPressTimer));
    bubble.addEventListener("mouseleave", () => clearTimeout(longPressTimer));
    bubble.addEventListener("touchstart", () => {
      longPressTimer = setTimeout(() => showEditMenu(0, 0, idx, text), 500);
    }, { passive: true });
    bubble.addEventListener("touchend", () => clearTimeout(longPressTimer));
  }
  wrap.appendChild(bubble);
  if (role === "ai") {
    const tpl = document.getElementById("actionBarTemplate");
    const clone = tpl.content.cloneNode(true);
    clone.querySelectorAll(".action-btn").forEach(btn => {
      btn.addEventListener("click", () => handleAction(btn.dataset.action, bubble, btn));
    });
    wrap.appendChild(clone);
  }
  messagesEl.appendChild(wrap);
  smoothScroll();
  return bubble;
}

function handleAction(action, bubble, btn) {
  const text = bubble.textContent;
  if (action === "copy") {
    navigator.clipboard.writeText(text);
    btn.classList.add("active");
    setTimeout(() => btn.classList.remove("active"), 800);
  }
  if (action === "like" || action === "dislike") {
    btn.parentElement.querySelectorAll(".action-btn").forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
  }
  if (action === "speak") {
    speakBixby(text);
  }
  if (action === "share") {
    if (navigator.share) navigator.share({ text });
    else navigator.clipboard.writeText(text);
  }
  if (action === "retry") {
    const lastUser = currentChat.messages.filter(m => m.role === "user").pop();
    if (lastUser) sendMessage(lastUser.text, true);
  }
}

function updateInputButtons() {
  const hasText = userInput.value.trim().length > 0;
  if (hasText) {
    voiceBtn.classList.add("hidden");
    sendBtn.classList.remove("hidden");
  } else {
    voiceBtn.classList.remove("hidden");
    sendBtn.classList.add("hidden");
  }
}

function startLiveVoice() {
  liveScreen.classList.remove("hidden");
  userInput.blur();
  liveText.textContent = "Listening...";
  const Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!Rec) {
    liveText.textContent = "Voice not supported on this browser";
    return;
  }
  liveRec = new Rec();
  liveRec.lang = "en-US";
  liveRec.continuous = false;
  liveRec.interimResults = true;
  liveRec.onresult = (e) => {
    const t = e.results[0][0].transcript;
    liveText.textContent = t;
    userInput.value = t;
    updateInputButtons();
  };
  liveRec.onerror = () => { liveText.textContent = "Could not hear. Try again."; };
  liveRec.onend = () => {
    if (userInput.value.trim()) {
      setTimeout(() => { stopLiveVoice(); sendMessage(); }, 400);
    }
  };
  try { liveRec.start(); } catch {}
}

function stopLiveVoice() {
  liveScreen.classList.add("hidden");
  if (liveRec) { try { liveRec.stop(); } catch {} liveRec = null; }
}

async function sendMessage(overrideText, isRetry) {
  const text = (overrideText || userInput.value).trim();
  if (!text || isGenerating) return;
  if (!currentChat) {
    currentChat = createChat(text);
  }
  welcomeScreen.classList.add("hidden");
  if (!isRetry) {
    const idx = currentChat.messages.length;
    addMessageToUI("user", text, idx);
    currentChat.messages.push({ role: "user", text });
    userInput.value = "";
    updateInputButtons();
    userInput.style.height = "auto";
  }
  if (isNewsQuestion(text)) {
    searchingBar.classList.remove("hidden");
    smoothScroll();
    await new Promise(r => setTimeout(r, 900));
    searchingBar.classList.add("hidden");
  }
  const aiBubble = addMessageToUI("ai", "", currentChat.messages.length);
  aiBubble.innerHTML = "";
  const cursor = document.createElement("span");
  cursor.className = "cursor";
  aiBubble.appendChild(cursor);
  isGenerating = true;
  abortCtrl = new AbortController();
  let fullText = "";
  try {
    const res = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ model: currentModel, messages: currentChat.messages }),
      signal: abortCtrl.signal
    });
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buf = "";
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buf += decoder.decode(value, { stream: true });
      const lines = buf.split("\n");
      buf = lines.pop();
      for (const line of lines) {
        const t = line.trim();
        if (!t.startsWith("data:")) continue;
        const data = t.slice(5).trim();
        if (!data) continue;
        try {
          const j = JSON.parse(data);
          if (j.error) { fullText = j.error; break; }
          if (j.text) {
            fullText += j.text;
            aiBubble.textContent = fullText;
            aiBubble.appendChild(cursor);
            smoothScroll();
          }
        } catch {}
      }
    }
  } catch {
    if (fullText === "") fullText = "Connection failed. Check your Render ENV keys and try again.";
  }
  cursor.remove();
  aiBubble.textContent = fullText;
  if (aiBubble.parentElement) aiBubble.parentElement.classList.add("finished");
  currentChat.messages.push({ role: "ai", text: fullText });
  updateChat(currentChat);
  renderHistory(searchHistory.value);
  isGenerating = false;
  if (localStorage.getItem("dark_nova_auto_speak") === "on") speakBixby(fullText);
}

document.getElementById("newChatBtn").addEventListener("click", startNewChat);
document.getElementById("newChatTopBtn").addEventListener("click", startNewChat);
document.getElementById("collapseBtn").addEventListener("click", () => {
  if (window.innerWidth <= 768) openSidebar();
  else sidebar.classList.toggle("hidden");
});
document.getElementById("menuBtn").addEventListener("click", openSidebar);
sidebarOverlay.addEventListener("click", closeSidebar);
document.getElementById("helpBtn").addEventListener("click", () => { window.location.href = "settings/settings.html"; });
document.getElementById("settingsBtn").addEventListener("click", () => { window.location.href = "settings/settings.html"; });
document.getElementById("moreBtn").addEventListener("click", () => { window.location.href = "settings/settings.html"; });
document.getElementById("plusBtn").addEventListener("click", () => {
  const input = document.createElement("input");
  input.type = "file";
  input.accept = "image/*,.pdf,.txt";
  input.onchange = () => {
    if (input.files[0]) {
      userInput.value = (userInput.value + " [Attached: " + input.files[0].name + "]").trim();
      updateInputButtons();
    }
  };
  input.click();
});

let touchStartX = 0;
document.addEventListener("touchstart", (e) => { touchStartX = e.touches[0].clientX; }, { passive: true });
document.addEventListener("touchend", (e) => {
  const dx = e.changedTouches[0].clientX - touchStartX;
  if (dx < -80 && sidebar.classList.contains("open")) closeSidebar();
  if (dx > 80 && touchStartX < 30) openSidebar();
}, { passive: true });

function startMicToInput() {
  const Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!Rec) { liveText.textContent = "Voice not supported"; return; }
  const r = new Rec();
  r.lang = "en-US";
  r.interimResults = true;
  r.onresult = (e) => {
    userInput.value = e.results[0][0].transcript;
    updateInputButtons();
  };
  try { r.start(); } catch {}
}

micBtn.addEventListener("click", startMicToInput);
voiceBtn.addEventListener("click", startLiveVoice);
document.getElementById("liveClose").addEventListener("click", stopLiveVoice);
document.getElementById("liveStop").addEventListener("click", stopLiveVoice);

modelBtn.addEventListener("click", (e) => {
  e.stopPropagation();
  modelMenu.classList.toggle("hidden");
});
document.addEventListener("click", (e) => {
  if (!modelMenu.classList.contains("hidden") && !modelMenu.contains(e.target) && e.target !== modelBtn) modelMenu.classList.add("hidden");
  if (!editMenu.classList.contains("hidden") && !editMenu.contains(e.target)) editMenu.classList.add("hidden");
});
modelMenu.querySelectorAll(".model-option").forEach(opt => {
  opt.addEventListener("click", (e) => {
    e.stopPropagation();
    currentModel = opt.dataset.model;
    localStorage.setItem("dark_nova_model", currentModel);
    currentModelEl.textContent = opt.dataset.model === "groq" ? "Groq Fast" : "Gemini Smart";
    modelMenu.querySelectorAll(".model-option").forEach(o => o.classList.remove("active"));
    opt.classList.add("active");
    modelMenu.classList.add("hidden");
  });
});

sendBtn.addEventListener("click", () => sendMessage());
userInput.addEventListener("input", () => {
  userInput.style.height = "auto";
  userInput.style.height = Math.min(userInput.scrollHeight, 140) + "px";
  updateInputButtons();
});
userInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey) {
    e.preventDefault();
    sendMessage();
  }
});
searchHistory.addEventListener("input", () => renderHistory(searchHistory.value));

if (currentModelEl) currentModelEl.textContent = currentModel === "groq" ? "Groq Fast" : "Gemini Smart";
if (window.applyTheme) window.applyTheme();
renderHistory();
updateInputButtons();
