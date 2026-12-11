let currentChat = null;
let currentModel = "gemini";
let isGenerating = false;
let abortCtrl = null;

const sidebar = document.getElementById("sidebar");
const historyList = document.getElementById("historyList");
const searchHistory = document.getElementById("searchHistory");
const welcomeScreen = document.getElementById("welcomeScreen");
const messagesEl = document.getElementById("messages");
const chatArea = document.getElementById("chatArea");
const userInput = document.getElementById("userInput");
const sendBtn = document.getElementById("sendBtn");
const voiceBtn = document.getElementById("voiceBtn");
const micBtn = document.getElementById("micBtn");
const plusBtn = document.getElementById("plusBtn");
const modelBtn = document.getElementById("modelBtn");
const modelMenu = document.getElementById("modelMenu");
const currentModelEl = document.getElementById("currentModel");
const searchingBar = document.getElementById("searchingBar");

function isNewsQuestion(text) {
  const t = text.toLowerCase();
  return ["today", "now", "latest", "news", "current", "2026", "who won", "price", "weather", "what happened", "recent", "live"].some(w => t.includes(w));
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
    d.onclick = (e) => {
      e.stopPropagation();
      deleteChat(c.id);
      if (currentChat && currentChat.id === c.id) startNewChat();
      renderHistory(searchHistory.value);
    };
    b.appendChild(s);
    b.appendChild(d);
    b.onclick = () => loadChat(c.id);
    historyList.appendChild(b);
  });
}

function loadChat(id) {
  const c = getChat(id);
  if (!c) return;
  currentChat = c;
  messagesEl.innerHTML = "";
  welcomeScreen.classList.add("hidden");
  c.messages.forEach(m => addMessageToUI(m.role, m.text, false));
  renderHistory(searchHistory.value);
  sidebar.classList.remove("open");
  chatArea.scrollTop = chatArea.scrollHeight;
}

function startNewChat() {
  currentChat = null;
  messagesEl.innerHTML = "";
  welcomeScreen.classList.remove("hidden");
  renderHistory(searchHistory.value);
  userInput.focus();
}

function addMessageToUI(role, text, animate) {
  const wrap = document.createElement("div");
  wrap.className = "msg " + (role === "user" ? "user" : "ai");
  const bubble = document.createElement("div");
  bubble.className = "bubble";
  bubble.textContent = text;
  wrap.appendChild(bubble);
  if (role === "ai") {
    const tpl = document.getElementById("actionBarTemplate");
    const clone = tpl.content.cloneNode(true);
    clone.querySelectorAll(".action-btn").forEach(btn => {
      btn.onclick = () => handleAction(btn.dataset.action, bubble, btn);
    });
    wrap.appendChild(clone);
  }
  messagesEl.appendChild(wrap);
  chatArea.scrollTop = chatArea.scrollHeight;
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
    const u = new SpeechSynthesisUtterance(text);
    speechSynthesis.speak(u);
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

async function sendMessage(overrideText, isRetry) {
  const text = (overrideText || userInput.value).trim();
  if (!text || isGenerating) return;

  if (!currentChat) {
    currentChat = createChat(text);
  }
  welcomeScreen.classList.add("hidden");

  if (!isRetry) {
    addMessageToUI("user", text, true);
    currentChat.messages.push({ role: "user", text });
    userInput.value = "";
    updateInputButtons();
    userInput.style.height = "auto";
  }

  if (isNewsQuestion(text)) {
    searchingBar.classList.remove("hidden");
    chatArea.scrollTop = chatArea.scrollHeight;
    await new Promise(r => setTimeout(r, 900));
    searchingBar.classList.add("hidden");
  }

  const aiBubble = addMessageToUI("ai", "", true);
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
          if (j.error) {
            fullText = j.error;
            break;
          }
          if (j.text) {
            fullText += j.text;
            aiBubble.textContent = fullText;
            aiBubble.appendChild(cursor);
            chatArea.scrollTop = chatArea.scrollHeight;
          }
        } catch {}
      }
    }
  } catch {
    if (fullText === "") fullText = "Connection failed. Check your Render ENV keys and try again.";
  }

  cursor.remove();
  aiBubble.textContent = fullText;
  currentChat.messages.push({ role: "ai", text: fullText });
  updateChat(currentChat);
  renderHistory(searchHistory.value);
  isGenerating = false;
}

document.getElementById("newChatBtn").onclick = startNewChat;
document.getElementById("newChatTopBtn").onclick = startNewChat;
document.getElementById("collapseBtn").onclick = () => sidebar.classList.toggle("hidden");
document.getElementById("menuBtn").onclick = () => sidebar.classList.add("open");
document.getElementById("helpBtn").onclick = () => alert("Dark Nova AI - Ask anything. Switch Gemini Smart / Groq Fast at the top.");
document.getElementById("settingsBtn").onclick = () => alert("Settings - Model: " + currentModel + "\nHistory is saved in your browser.");
document.getElementById("shareBtn").onclick = () => {
  if (navigator.share) navigator.share({ title: "Dark Nova AI", url: location.href });
  else navigator.clipboard.writeText(location.href);
};
document.getElementById("moreBtn").onclick = () => alert("Dark Nova AI - Built for speed and smart answers.");
document.getElementById("plusBtn").onclick = () => alert("Attach coming soon - you can paste text for now.");
document.getElementById("micBtn").onclick = () => {
  const rec = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!rec) return alert("Voice not supported on this browser.");
  const r = new rec();
  r.lang = "en-US";
  r.onresult = (e) => {
    userInput.value = e.results[0][0].transcript;
    updateInputButtons();
  };
  r.start();
};
voiceBtn.onclick = () => {
  const rec = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!rec) return alert("Voice not supported on this browser.");
  const r = new rec();
  r.lang = "en-US";
  r.onresult = (e) => {
    userInput.value = e.results[0][0].transcript;
    updateInputButtons();
  };
  r.start();
};

modelBtn.onclick = (e) => {
  e.stopPropagation();
  modelMenu.classList.toggle("hidden");
};
document.addEventListener("click", () => modelMenu.classList.add("hidden"));
modelMenu.querySelectorAll(".model-option").forEach(opt => {
  opt.onclick = (e) => {
    e.stopPropagation();
    currentModel = opt.dataset.model;
    currentModelEl.textContent = opt.dataset.model === "groq" ? "Groq Fast" : "Gemini Smart";
    modelMenu.querySelectorAll(".model-option").forEach(o => o.classList.remove("active"));
    opt.classList.add("active");
    modelMenu.classList.add("hidden");
  };
});

sendBtn.onclick = () => sendMessage();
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

renderHistory();
updateInputButtons();
