// A modalidade evita animações nas ações de teclado e nas ativações assistivas.
const root = document.documentElement;
root.dataset.inputMethod = "keyboard";
document.addEventListener("pointerdown", () => { root.dataset.inputMethod = "pointer"; }, true);
document.addEventListener("keydown", () => { root.dataset.inputMethod = "keyboard"; }, true);
document.addEventListener("click", (event) => {
  if (event.detail === 0) root.dataset.inputMethod = "keyboard";
}, true);

const buttonWidths = new WeakMap();

export function setBusyState(button, busy) {
  if (busy && !buttonWidths.has(button)) {
    buttonWidths.set(button, button.style.minInlineSize);
    // Medida dinâmica mantém o alvo estável quando o rótulo muda, sem impedir redução da tela.
    button.style.minInlineSize = `min(100%, ${button.getBoundingClientRect().width}px)`;
  }
  if (!busy && buttonWidths.has(button)) {
    button.style.minInlineSize = buttonWidths.get(button);
    buttonWidths.delete(button);
  }
  button.setAttribute("aria-busy", String(busy));
}

export function setButtonLoading(button, busy, loadingLabel) {
  if (!button.dataset.defaultLabel) button.dataset.defaultLabel = button.textContent.trim();
  setBusyState(button, busy);
  button.disabled = busy;
  button.textContent = busy ? loadingLabel : button.dataset.defaultLabel;
}
