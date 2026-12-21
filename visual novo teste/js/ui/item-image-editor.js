import { prepareImageFile, validateImageSignature } from "./image-picker.js";

export function createItemImageEditor({ root, onFeedback, onProcessing }) {
  const galleryInput = root.querySelector("[data-photo-gallery-input]");
  const cameraInput = root.querySelector("[data-photo-camera-input]");
  const galleryButton = root.querySelector("[data-photo-gallery]");
  const cameraButton = root.querySelector("[data-photo-camera]");
  const preview = root.querySelector("[data-photo-preview]");
  const image = root.querySelector("[data-photo-image]");
  const fallback = root.querySelector("[data-photo-fallback]");
  const name = root.querySelector("[data-photo-name]");
  const details = root.querySelector("[data-photo-details]");
  const revert = root.querySelector("[data-photo-revert]");
  let originalUrl = "";
  let previewUrl = "";
  let file = null;
  let processing = false;
  let locked = false;
  let version = 0;

  function releasePreview() {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    previewUrl = "";
  }

  function render() {
    root.disabled = locked || processing;
    root.setAttribute("aria-busy", String(processing));
    revert.hidden = !file;
    const source = previewUrl || originalUrl;
    preview.hidden = !source;
    if (source && image.getAttribute("src") !== source) {
      image.hidden = false;
      fallback.hidden = true;
      image.src = source;
    } else if (!source) {
      image.removeAttribute("src");
      image.hidden = true;
      fallback.hidden = true;
      image.alt = "";
      name.textContent = "";
      details.textContent = "";
    }
  }

  async function selectPhoto(input) {
    const selected = input.files?.[0];
    if (!selected || locked || processing) return;
    const currentVersion = ++version;
    processing = true;
    render();
    onProcessing(true);
    onFeedback("Preparando a foto…");
    try {
      await validateImageSignature(selected);
      const prepared = await prepareImageFile(selected, { fallbackToOriginal: true });
      if (currentVersion !== version) return;
      releasePreview();
      file = prepared.file;
      previewUrl = URL.createObjectURL(file);
      image.alt = `Prévia de ${prepared.originalName}`;
      name.textContent = prepared.originalName;
      details.textContent = prepared.details;
      onFeedback("");
    } catch (error) {
      if (currentVersion === version) onFeedback(error.message, "error");
    } finally {
      if (currentVersion === version) {
        processing = false;
        galleryInput.value = "";
        cameraInput.value = "";
        render();
        onProcessing(false);
      }
    }
  }

  galleryButton.addEventListener("click", () => galleryInput.click());
  cameraButton.addEventListener("click", () => cameraInput.click());
  galleryInput.addEventListener("change", () => selectPhoto(galleryInput));
  cameraInput.addEventListener("change", () => selectPhoto(cameraInput));
  revert.addEventListener("click", () => {
    if (locked || processing) return;
    releasePreview();
    file = null;
    image.alt = "Foto atual do brinquedo";
    name.textContent = "Foto atual";
    details.textContent = "";
    render();
    onFeedback("");
    galleryButton.focus();
  });
  image.addEventListener("error", () => {
    if (!image.hasAttribute("src")) return;
    image.hidden = true;
    fallback.hidden = false;
  });

  return {
    getFile: () => file,
    isProcessing: () => processing,
    setLocked(value) { locked = value; render(); },
    reset(url = "") {
      version += 1;
      releasePreview();
      originalUrl = url || "";
      file = null;
      processing = false;
      locked = false;
      image.alt = originalUrl ? "Foto atual do brinquedo" : "";
      name.textContent = originalUrl ? "Foto atual" : "";
      details.textContent = "";
      galleryInput.value = "";
      cameraInput.value = "";
      render();
      onProcessing(false);
    },
  };
}
