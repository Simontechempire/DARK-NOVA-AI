// DARK NOVA - HISTORY SAVED IN BROWSER, NO BACKEND
const HISTORY_KEY = "dark_nova_history_v1";

function getAllChats() {
  try { return JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]"); } catch (e) { return []; }
}
function saveAllChats(list) {
  localStorage.setItem(HISTORY_KEY, JSON.stringify(list));
}
function createChat(firstText) {
  const chats = getAllChats();
  const chat = {
    id: Date.now().toString(),
    title: (firstText || "New chat").slice(0, 45),
    messages: [],
    createdAt: Date.now()
  };
  chats.unshift(chat);
  saveAllChats(chats);
  return chat;
}
function getChat(id) {
  return getAllChats().find(c => c.id === id);
}
function updateChat(chat) {
  const chats = getAllChats();
  const i = chats.findIndex(c => c.id === chat.id);
  if (i >= 0) chats[i] = chat;
  else chats.unshift(chat);
  saveAllChats(chats);
}
function deleteChat(id) {
  saveAllChats(getAllChats().filter(c => c.id !== id));
}
function searchChats(q) {
  if (!q) return getAllChats();
  q = q.toLowerCase();
  return getAllChats().filter(c =>
    c.title.toLowerCase().includes(q) ||
    c.messages.some(m => m.text.toLowerCase().includes(q))
  );
}
