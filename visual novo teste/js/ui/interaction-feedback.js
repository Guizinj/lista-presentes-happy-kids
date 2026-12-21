// A modalidade evita animações nas ações de teclado e nas ativações assistivas.
const root = document.documentElement;
const contentAnimations = new WeakMap();
const activeAnimations = new Set();
root.dataset.inputMethod = "keyboard";
document.addEventListener("pointerdown", () => { root.dataset.inputMethod = "pointer"; }, true);
document.addEventListener("keydown", () => {
  root.dataset.inputMethod = "keyboard";
  activeAnimations.forEach((animation) => animation.cancel());
}, true);
document.addEventListener("click", (event) => {
  if (event.detail === 0) root.dataset.inputMethod = "keyboard";
}, true);

const buttonWidths = new WeakMap();

export function cancelContentAnimation(element) {
  contentAnimations.get(element)?.cancel();
  contentAnimations.delete(element);
}

export function animateContentChange(element) {
  cancelContentAnimation(element);
  if (root.dataset.inputMethod !== "pointer" || !element.animate) return;
  const styles = getComputedStyle(root);
  const animation = element.animate([{ opacity: 0.5 }, { opacity: 1 }], {
    duration: parseFloat(styles.getPropertyValue("--duration-press")) || 160,
    easing: styles.getPropertyValue("--ease-out").trim() || "cubic-bezier(0.23, 1, 0.32, 1)",
  });
  contentAnimations.set(element, animation);
  activeAnimations.add(animation);
  const cleanUp = () => {
    activeAnimations.delete(animation);
    if (contentAnimations.get(element) === animation) contentAnimations.delete(element);
  };
  animation.onfinish = cleanUp;
  animation.oncancel = cleanUp;
}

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
