// ============================================================
//  GARDEN AI — script.js
//  Full JS: chat, AI-powered responses, dark mode, settings
// ============================================================

const ANTHROPIC_API = "https://api.anthropic.com/v1/messages";
const MODEL         = "claude-sonnet-4-20250514";

const SYSTEM_PROMPT = `You are GardenAI, a friendly and knowledgeable gardening assistant.
You help users with:
- Planting schedules and seasonal advice
- Watering and fertilizing guidance
- Pest and disease identification and treatment
- Soil preparation and composting tips
- Plant recommendations for their climate/space
- Step-by-step care guides

When a user describes a plant or project, respond with a structured JSON object (and ONLY JSON, no markdown fences) like:
{
  "type": "plant_card",
  "title": "Growing Tomatoes",
  "difficulty": "Intermediate",
  "sunlight": "Full sun (6–8 hrs/day)",
  "water": "Deep watering 2–3× per week",
  "season": "Spring through Summer",
  "tips": ["Tip 1", "Tip 2", "Tip 3"],
  "steps": ["Step 1", "Step 2", "Step 3", "Step 4"],
  "reply": "A short friendly message to the user."
}

For general gardening questions (not describing a specific plant/project), respond with plain JSON:
{
  "type": "text",
  "reply": "Your friendly, helpful answer here."
}

Always respond ONLY with valid JSON. Do not use markdown or code fences.`;

// ── State ─────────────────────────────────────────────────
const conversationHistory = [];

// ── DOM Refs ───────────────────────────────────────────────
const chatMessages  = document.getElementById("chatMessages");
const userInput     = document.getElementById("userInput");
const sendBtn       = document.getElementById("sendBtn");
const settingsPanel = document.getElementById("settingsPanel");
const settingsToggle= document.getElementById("settingsToggle");
const closeSettings = document.getElementById("closeSettings");
const darkModeToggle= document.getElementById("darkMode");

// ── Settings Sidebar (mobile) ──────────────────────────────
settingsToggle?.addEventListener("click", () => settingsPanel.classList.add("open"));
closeSettings?.addEventListener("click", () => settingsPanel.classList.remove("open"));

// ── Dark Mode ──────────────────────────────────────────────
darkModeToggle?.addEventListener("change", () => {
    document.body.classList.toggle("light", !darkModeToggle.checked);
});
// Default: dark mode ON (body has dark vars by default)
darkModeToggle.checked = true;

// ── Send on Enter ──────────────────────────────────────────
userInput?.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        sendMessage();
    }
});

// ── Quick Action Buttons ───────────────────────────────────
function quickAction(text) {
    userInput.value = text;
    sendMessage();
}

// ── Clear Chat ─────────────────────────────────────────────
function clearChat() {
    conversationHistory.length = 0;
    chatMessages.innerHTML = "";
    appendBotMessage("Chat cleared! 🌱 What can I help you grow today?");
}

// ── Append User Message ────────────────────────────────────
function appendUserMessage(text) {
    const div = document.createElement("div");
    div.className = "message user-message";
    div.innerHTML = `<div class="message-bubble">${escapeHTML(text)}</div>`;
    chatMessages.appendChild(div);
    scrollToBottom();
}

// ── Append Bot Text Message ────────────────────────────────
function appendBotMessage(html) {
    const div = document.createElement("div");
    div.className = "message bot-message";
    div.innerHTML = `<span class="bot-avatar">🌱</span><div class="message-bubble">${html}</div>`;
    chatMessages.appendChild(div);
    scrollToBottom();
    return div;
}

// ── Append Plant Card ──────────────────────────────────────
function appendPlantCard(data) {
    // Short text reply first
    if (data.reply) appendBotMessage(data.reply);

    const stepsHTML = data.steps && data.steps.length
        ? `<div class="card-steps"><div class="card-label" style="margin-bottom:6px;">📋 Steps:</div><ol>${data.steps.map(s => `<li>${escapeHTML(s)}</li>`).join("")}</ol></div>`
        : "";

    const tipsHTML = data.tips && data.tips.length
        ? `<div class="card-row"><span class="card-label">💡 Tips:</span><span>${data.tips.map(t => `• ${escapeHTML(t)}`).join("<br>")}</span></div>`
        : "";

    const card = document.createElement("div");
    card.className = "plant-card";
    card.innerHTML = `
        <div class="plant-card-title">🌿 ${escapeHTML(data.title || "Plant Guide")}</div>
        ${data.difficulty ? `<div class="card-row"><span class="card-label">⚡ Difficulty:</span><span>${escapeHTML(data.difficulty)}</span></div>` : ""}
        ${data.sunlight   ? `<div class="card-row"><span class="card-label">☀️ Sunlight:</span><span>${escapeHTML(data.sunlight)}</span></div>` : ""}
        ${data.water      ? `<div class="card-row"><span class="card-label">💧 Watering:</span><span>${escapeHTML(data.water)}</span></div>` : ""}
        ${data.season     ? `<div class="card-row"><span class="card-label">📅 Best Season:</span><span>${escapeHTML(data.season)}</span></div>` : ""}
        ${tipsHTML}
        ${stepsHTML}
    `;
    chatMessages.appendChild(card);
    scrollToBottom();
}

// ── Typing Indicator ───────────────────────────────────────
function showTyping() {
    const wrap = document.createElement("div");
    wrap.className = "message bot-message";
    wrap.id = "typingIndicator";
    wrap.innerHTML = `<span class="bot-avatar">🌱</span><div class="typing-indicator"><span></span><span></span><span></span></div>`;
    chatMessages.appendChild(wrap);
    scrollToBottom();
}
function hideTyping() {
    document.getElementById("typingIndicator")?.remove();
}

// ── Main Send ──────────────────────────────────────────────
async function sendMessage() {
    const text = userInput.value.trim();
    if (!text) return;

    userInput.value = "";
    sendBtn.disabled = true;

    appendUserMessage(text);
    showTyping();

    conversationHistory.push({ role: "user", content: text });

    try {
        const response = await fetch(ANTHROPIC_API, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                model: MODEL,
                max_tokens: 1000,
                system: SYSTEM_PROMPT,
                messages: conversationHistory,
            }),
        });

        const data = await response.json();

        // Extract raw text
        const rawText = (data.content || [])
            .map(block => block.type === "text" ? block.text : "")
            .join("");

        hideTyping();

        // Parse JSON
        let parsed;
        try {
            // Strip any accidental fences
            const clean = rawText.replace(/```json|```/gi, "").trim();
            parsed = JSON.parse(clean);
        } catch {
            // Fallback: show raw text
            appendBotMessage(escapeHTML(rawText));
            conversationHistory.push({ role: "assistant", content: rawText });
            sendBtn.disabled = false;
            return;
        }

        conversationHistory.push({ role: "assistant", content: rawText });

        if (parsed.type === "plant_card") {
            appendPlantCard(parsed);
        } else {
            appendBotMessage(parsed.reply || "I'm here to help with all things gardening! 🌿");
        }

    } catch (err) {
        hideTyping();
        appendBotMessage("🌧️ Something went wrong connecting to the garden. Please try again!");
        console.error("Garden AI error:", err);
    }

    sendBtn.disabled = false;
}

// ── Helpers ────────────────────────────────────────────────
function scrollToBottom() {
    chatMessages.scrollTo({ top: chatMessages.scrollHeight, behavior: "smooth" });
}

function escapeHTML(str) {
    return String(str)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
}
