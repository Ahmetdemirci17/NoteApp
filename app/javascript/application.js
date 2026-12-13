
if (!document.getElementById("fox-password-styles")) {
  const style = document.createElement("style");
  style.id = "fox-password-styles";
  style.textContent = [
    ".fox-stack-root { isolation: isolate; }",
    ".fox-card-host { position: relative !important; overflow: visible !important; z-index: 2; }",
    ".fox-top-head { position: absolute; left: 50%; top: -54px; width: 108px; height: 84px; transform: translateX(-50%) translateY(0px); opacity: 1; transition: transform 0.45s cubic-bezier(0.4, 0, 0.2, 1) 0.2s, opacity 0.32s ease 0.2s; z-index: -1; pointer-events: none; }",
    ".fox-top-head.is-hidden { transform: translateX(-50%) translateY(36px); opacity: 0; transition: transform 0.4s cubic-bezier(0.4, 0, 0.2, 1) 0s, opacity 0.28s ease 0s; }",
    ".fox-side-head { position: absolute; left: 0; top: 68%; width: 112px; height: 88px; display: block; overflow: visible; transform-origin: 50% 50%; transform: translate(12px, -50%) rotate(-90deg); opacity: 0; transition: transform 0.36s cubic-bezier(0.4, 0, 0.2, 1) 0s, opacity 0.24s ease 0s; z-index: -1; pointer-events: none; }",
    ".fox-card-host.is-peeking .fox-side-head { transform: translate(-74px, -50%) rotate(-90deg); opacity: 1; transition: transform 0.54s cubic-bezier(0.22, 1.24, 0.36, 1) 0.32s, opacity 0.32s ease 0.32s; }",
    ".fox-side-paws { position: absolute; left: -6px; top: 68%; width: 28px; height: 88px; display: block; overflow: visible; transform: translate(-10px, -50%); opacity: 0; transition: transform 0.28s cubic-bezier(0.4, 0, 0.2, 1) 0s, opacity 0.18s ease 0s; z-index: 20; pointer-events: none; }",
    ".fox-card-host.is-peeking .fox-side-paws { transform: translate(0px, -50%); opacity: 1; transition: transform 0.38s cubic-bezier(0.22, 1.32, 0.36, 1) 0.3s, opacity 0.22s ease 0.3s; }",
    ".fox-blink { transform-box: fill-box; transform-origin: 50% 50%; animation: fox-blink 4.6s ease-in-out infinite; }",
    ".fox-side-blink { transform-box: fill-box; transform-origin: 50% 50%; animation: fox-blink 3.9s ease-in-out 0.9s infinite; }",
    ".fox-ear-left { transform-box: fill-box; transform-origin: 70% 90%; animation: fox-ear-left 5.4s ease-in-out infinite; }",
    ".fox-ear-right { transform-box: fill-box; transform-origin: 30% 90%; animation: fox-ear-right 6.2s ease-in-out 1.4s infinite; }",
    ".fox-card-host.is-typing .fox-ear-right { animation: fox-ear-alert 0.28s ease-out 1; }",
    ".fox-side-pupil { transition: transform 0.16s ease-out; }",
    ".fox-field { position: relative; display: flex; align-items: center; gap: 6px; width: 100%; }",
    ".fox-input { flex: 1; min-width: 0; }",
    ".fox-toggle { flex-shrink: 0; border: 1px solid #2e3646; background: #1a202c; color: #e6edf7; font-size: 12px; padding: 6px 10px; border-radius: 8px; cursor: pointer; }",
    "@keyframes fox-blink { 0%, 91%, 100% { transform: scaleY(1); } 94% { transform: scaleY(0.1); } 97% { transform: scaleY(1); } }",
    "@keyframes fox-ear-left { 0%, 84%, 100% { transform: rotate(0deg); } 88% { transform: rotate(-9deg); } 92% { transform: rotate(3deg); } 95% { transform: rotate(-3deg); } }",
    "@keyframes fox-ear-right { 0%, 80%, 100% { transform: rotate(0deg); } 84% { transform: rotate(10deg); } 88% { transform: rotate(-4deg); } 91% { transform: rotate(4deg); } }",
    "@keyframes fox-ear-alert { 0% { transform: rotate(0deg); } 45% { transform: rotate(12deg); } 100% { transform: rotate(0deg); } }",
    "@media (prefers-reduced-motion: reduce) { .fox-blink, .fox-side-blink, .fox-ear-left, .fox-ear-right { animation: none !important; } .fox-top-head, .fox-side-head, .fox-side-paws, .fox-side-pupil { transition-duration: 0.08s !important; transition-delay: 0s !important; } }"
  ].join("\n");
  document.head.appendChild(style);
}

function renderFoxTopHead() {
  return [
    '<div class="fox-top-head" data-fox-top aria-hidden="true">',
    '  <svg viewBox="0 0 112 88" width="108" height="84" stroke-linejoin="round" stroke-linecap="round">',
    '    <g class="fox-ear-left">',
    '      <polygon points="18,38 14,6 44,22" fill="#0f131a" stroke="#f5f7fa" stroke-width="2.4"/>',
    '    </g>',
    '    <g class="fox-ear-right">',
    '      <polygon points="94,38 98,6 68,22" fill="#0f131a" stroke="#f5f7fa" stroke-width="2.4"/>',
    '    </g>',
    '    <path d="M13,47 C13,25 32,18 56,18 C80,18 99,25 99,47 L56,80 Z" fill="#0f131a" stroke="#f5f7fa" stroke-width="2.4"/>',
    '    <path d="M16,49 C32,49 44,60 56,80" fill="none" stroke="#f5f7fa" stroke-width="1.8" opacity="0.85"/>',
    '    <path d="M96,49 C80,49 68,60 56,80" fill="none" stroke="#f5f7fa" stroke-width="1.8" opacity="0.85"/>',
    '    <g class="fox-blink">',
    '      <circle cx="39" cy="44" r="3.6" fill="#f5f7fa"/>',
    '      <circle cx="73" cy="44" r="3.6" fill="#f5f7fa"/>',
    '    </g>',
    '    <polygon points="51,60 61,60 56,66" fill="#f5f7fa"/>',
    '    <path d="M51.5,70 Q54,72.5 56,70 Q58,72.5 60.5,70" fill="none" stroke="#f5f7fa" stroke-width="1.7"/>',
    '  </svg>',
    '</div>'
  ].join("\n");
}

function renderFoxSideHead() {
  return [
    '<svg class="fox-side-head" data-fox-side-head viewBox="0 0 112 88" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">',
    '  <g class="fox-ear-left">',
    '    <polygon points="18,38 14,6 44,22" fill="#0f131a" stroke="#f5f7fa" stroke-width="2.4"/>',
    '  </g>',
    '  <g class="fox-ear-right">',
    '    <polygon points="94,38 98,6 68,22" fill="#0f131a" stroke="#f5f7fa" stroke-width="2.4"/>',
    '  </g>',
    '  <path d="M13,47 C13,25 32,18 56,18 C80,18 99,25 99,47 L56,80 Z" fill="#0f131a" stroke="#f5f7fa" stroke-width="2.4"/>',
    '  <path d="M16,49 C32,49 44,60 56,80" fill="none" stroke="#f5f7fa" stroke-width="1.8" opacity="0.85"/>',
    '  <path d="M96,49 C80,49 68,60 56,80" fill="none" stroke="#f5f7fa" stroke-width="1.8" opacity="0.85"/>',
    '  <g class="fox-side-pupil" data-fox-side-pupil>',
    '    <g class="fox-side-blink">',
    '      <ellipse cx="40" cy="46" rx="4" ry="2.6" fill="#f5f7fa"/>',
    '      <ellipse cx="72" cy="46" rx="4" ry="2.6" fill="#f5f7fa"/>',
    '    </g>',
    '  </g>',
    '  <line x1="32" y1="40" x2="46" y2="43" stroke="#f5f7fa" stroke-width="2"/>',
    '  <line x1="80" y1="40" x2="66" y2="43" stroke="#f5f7fa" stroke-width="2"/>',
    '  <polygon points="51,60 61,60 56,66" fill="#f5f7fa"/>',
    '  <path d="M51,70 Q56,72 61,68" fill="none" stroke="#f5f7fa" stroke-width="1.7"/>',
    '</svg>'
  ].join("\n");
}

function renderFoxSidePaws() {
  return [
    '<svg class="fox-side-paws" data-fox-side-paws viewBox="0 0 28 88" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">',
    '  <g transform="translate(2, 16)">',
    '    <rect x="0" y="0" width="22" height="14" rx="7" fill="#0f131a" stroke="#f5f7fa" stroke-width="2"/>',
    '    <line x1="12" y1="4.8" x2="19" y2="4.8" stroke="#f5f7fa" stroke-width="1.5"/>',
    '    <line x1="12" y1="9.2" x2="19" y2="9.2" stroke="#f5f7fa" stroke-width="1.5"/>',
    '  </g>',
    '  <g transform="translate(2, 58)">',
    '    <rect x="0" y="0" width="22" height="14" rx="7" fill="#0f131a" stroke="#f5f7fa" stroke-width="2"/>',
    '    <line x1="12" y1="4.8" x2="19" y2="4.8" stroke="#f5f7fa" stroke-width="1.5"/>',
    '    <line x1="12" y1="9.2" x2="19" y2="9.2" stroke="#f5f7fa" stroke-width="1.5"/>',
    '  </g>',
    '</svg>'
  ].join("\n");
}

function findOuterCard(el) {
  let node = el.closest("form") || el;
  let best = null;
  while (node && node.parentElement && node.parentElement !== document.body) {
    const cs = getComputedStyle(node);
    const hasBg =
      cs.backgroundColor !== "rgba(0, 0, 0, 0)" &&
      cs.backgroundColor !== "transparent";
    const hasRadius = parseFloat(cs.borderTopLeftRadius) >= 12;
    if (hasBg && hasRadius && node.offsetHeight >= 420 && node.offsetWidth <= 560) {
      best = node;
    }
    node = node.parentElement;
  }
  return best || (el.closest("form") && el.closest("form").parentElement) || el.closest("form");
}

function renderFoxPassword({
  name = "password",
  placeholder = "Şifreni yaz...",
  autocomplete = "current-password",
} = {}) {
  const wrap = document.createElement("div");
  wrap.className = "fox-field";
  wrap.setAttribute("data-fox-password", "");

  const input = document.createElement("input");
  input.type = "password";
  input.name = name;
  input.placeholder = placeholder;
  input.autocomplete = autocomplete;
  input.className = "fox-input";
  input.setAttribute("data-fox-input", "");

  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "fox-toggle";
  btn.setAttribute("aria-pressed", "false");
  btn.setAttribute("data-fox-toggle", "");
  btn.textContent = "Göster";

  wrap.append(input, btn);
  return wrap;
}

function updateFoxGaze(card, input) {
  const pupilGroup = card ? card.querySelector("[data-fox-side-pupil]") : null;
  if (!pupilGroup) return;

  if (input.type !== "text") {
    pupilGroup.style.transform = "translate(0px, 0px)";
    return;
  }

  const progress = Math.min(input.value.length / 18, 1);
  const x = -2.2 + progress * 4.4;
  pupilGroup.style.transform = "translate(" + x + "px, 2.5px)";
}

function mountFoxPassword() {
  document.querySelectorAll('input[type="password"]').forEach((input) => {
    if (input.dataset.foxMounted || input.closest("[data-fox-password]")) return;
    input.dataset.foxMounted = "true";

    const field = renderFoxPassword({
      name: input.name || "password",
      placeholder: input.placeholder || "Şifreni yaz...",
      autocomplete: input.autocomplete || "current-password",
    });

    const newInput = field.querySelector("[data-fox-input]");
    if (input.id) newInput.id = input.id;
    newInput.required = input.required;
    newInput.value = input.value;
    input.replaceWith(field);

    const card = findOuterCard(field);
    if (card) {
      if (card.parentElement) {card.parentElement.classList.add("fox-stack-root");
}
card.classList.add("fox-card-host");
if (!card.querySelector("[data-fox-top]")) {
card.insertAdjacentHTML("afterbegin", renderFoxTopHead());
}
if (!card.querySelector("[data-fox-side-head]")) {
card.insertAdjacentHTML("afterbegin", renderFoxSideHead());
}
if (!card.querySelector("[data-fox-side-paws]")) {
card.insertAdjacentHTML("beforeend", renderFoxSidePaws());
}
}
});
}
if (!window.__foxPasswordBound) {
window.__foxPasswordBound = true;
let typingTimer = null;
mountFoxPassword();
document.addEventListener("DOMContentLoaded", mountFoxPassword);
document.addEventListener("turbo:load", mountFoxPassword);
new MutationObserver(mountFoxPassword).observe(document.documentElement, {
childList: true,
subtree: true,
});
document.addEventListener("click", (event) => {
const toggle = event.target.closest("[data-fox-toggle]");
if (!toggle) return;
const wrapper = toggle.closest("[data-fox-password]");
const input = wrapper ? wrapper.querySelector("[data-fox-input]") : null;
const card = wrapper ? wrapper.closest(".fox-card-host") : null;
const topFox = card ? card.querySelector("[data-fox-top]") : null;
if (!wrapper || !input || !card) return;
const show = input.type === "password";
input.type = show ? "text" : "password";
toggle.textContent = show ? "Gizle" : "Göster";
toggle.setAttribute("aria-pressed", String(show));
if (topFox) topFox.classList.toggle("is-hidden", show);
card.classList.toggle("is-peeking", show);
updateFoxGaze(card, input);
});
document.addEventListener("input", (event) => {
const input = event.target.closest("[data-fox-input]");
const card = input ? input.closest(".fox-card-host") : null;
if (!card || !input) return;
updateFoxGaze(card, input);
if (input.type === "text") {
card.classList.add("is-typing");
clearTimeout(typingTimer);
typingTimer = setTimeout(() => card.classList.remove("is-typing"), 200);
}
});
}