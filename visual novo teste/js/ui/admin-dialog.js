export function createAdminDialog({
  dialog,
  initialFocus,
  canClose = () => true,
  onCloseBlocked = () => {},
  onClose = () => {},
  getReturnFocus,
}) {
  let opener = null;
  let scrollPosition = 0;
  let startedOnBackdrop = false;

  function isOutside(event) {
    if (event.target !== dialog) return false;
    const bounds = dialog.getBoundingClientRect();
    return event.clientX < bounds.left || event.clientX > bounds.right ||
      event.clientY < bounds.top || event.clientY > bounds.bottom;
  }

  function requestClose() {
    if (!canClose()) {
      onCloseBlocked();
      return;
    }
    dialog.close("cancel");
  }

  for (const button of dialog.querySelectorAll("[data-dialog-close]")) {
    button.addEventListener("click", requestClose);
  }

  dialog.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !canClose()) {
      event.preventDefault();
      onCloseBlocked();
    }
  });

  dialog.addEventListener("cancel", (event) => {
    if (!canClose()) {
      event.preventDefault();
      onCloseBlocked();
    }
  });

  dialog.addEventListener("pointerdown", (event) => {
    startedOnBackdrop = isOutside(event);
  });

  dialog.addEventListener("click", (event) => {
    if (startedOnBackdrop && isOutside(event)) requestClose();
    startedOnBackdrop = false;
  });

  dialog.addEventListener("close", () => {
    const returnFocus = getReturnFocus?.() || opener;
    document.body.classList.remove("admin-dialog-open");
    document.body.style.removeProperty("--admin-dialog-scroll-offset");
    document.body.style.removeProperty("--admin-dialog-scrollbar-gap");
    window.scrollTo(0, scrollPosition);
    onClose(dialog.returnValue);
    if (returnFocus?.isConnected) returnFocus.focus({ preventScroll: true });
    opener = null;
  });

  return {
    open(trigger = document.activeElement) {
      if (dialog.open) return;
      opener = trigger;
      scrollPosition = window.scrollY;
      const scrollbarGap = window.innerWidth - document.documentElement.clientWidth;
      document.body.style.setProperty("--admin-dialog-scroll-offset", `-${scrollPosition}px`);
      document.body.style.setProperty("--admin-dialog-scrollbar-gap", `${scrollbarGap}px`);
      document.body.classList.add("admin-dialog-open");
      dialog.returnValue = "";
      dialog.showModal();
      dialog.scrollTop = 0;
      window.requestAnimationFrame(() => {
        if (dialog.open) initialFocus?.focus({ preventScroll: true });
      });
    },
    close(value = "cancel") {
      if (dialog.open) dialog.close(value);
    },
  };
}
