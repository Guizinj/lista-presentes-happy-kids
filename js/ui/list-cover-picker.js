import { prepareImageFile } from "./image-picker.js";

async function validateImageType(file) {
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const jpeg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  const png = [137, 80, 78, 71, 13, 10, 26, 10].every((value, index) => bytes[index] === value);
  const webp = String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" &&
    String.fromCharCode(...bytes.slice(8, 12)) === "WEBP";
  if (!(file.type === "image/jpeg" && jpeg || file.type === "image/png" && png ||
      file.type === "image/webp" && webp)) {
    throw new Error("Escolha uma foto JPG, PNG ou WebP válida para a capa.");
  }
}

export function createListCoverPicker({ root, onFeedback, onProcessing }) {
  const galleryInput = root.querySelector("[data-cover-gallery-input]");
  const cameraInput = root.querySelector("[data-cover-camera-input]");
  const galleryButton = root.querySelector("[data-cover-gallery]");
  const cameraButton = root.querySelector("[data-cover-camera]");
  const preview = root.querySelector("[data-cover-preview]");
  const image = root.querySelector("[data-cover-image]");
  const fallback = root.querySelector("[data-cover-fallback]");
  const name = root.querySelector("[data-cover-name]");
  const details = root.querySelector("[data-cover-details]");
  const remove = root.querySelector("[data-cover-remove]");
  let file = null;
  let existingUrl = "";
  let objectUrl = "";
  let removed = false;
  let processing = false;
  let disabled = false;
  let version = 0;

  function releaseObjectUrl() {
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    objectUrl = "";
  }

  function render() {
    root.disabled = disabled || processing;
    root.setAttribute("aria-busy", String(processing));
    const source = objectUrl || (removed ? "" : existingUrl);
    preview.hidden = !source;
    galleryButton.textContent = source ? "Trocar capa" : "Escolher da galeria";
    if (source) {
      if (image.getAttribute("src") !== source) {
        image.hidden = false;
        fallback.hidden = true;
        image.src = source;
      }
    } else {
      image.removeAttribute("src");
      image.hidden = true;
      fallback.hidden = true;
      name.textContent = "";
      details.textContent = "";
    }
  }

  async function selectFile(input) {
    const selected = input.files?.[0];
    if (!selected || disabled || processing) return;
    const selectionVersion = ++version;
    processing = true;
    render();
    onProcessing(true);
    onFeedback("Preparando a capa…");
    try {
      await validateImageType(selected);
      const prepared = await prepareImageFile(selected, { fallbackToOriginal: true });
      if (selectionVersion !== version) return;
      releaseObjectUrl();
      file = prepared.file;
      objectUrl = URL.createObjectURL(file);
      removed = false;
      name.textContent = prepared.originalName;
      details.textContent = prepared.details;
      onFeedback("");
    } catch (error) {
      if (selectionVersion === version) onFeedback(error.message, "error");
    } finally {
      if (selectionVersion === version) {
        galleryInput.value = "";
        cameraInput.value = "";
        processing = false;
        render();
        onProcessing(false);
      }
    }
  }

  galleryButton.addEventListener("click", () => galleryInput.click());
  cameraButton.addEventListener("click", () => cameraInput.click());
  galleryInput.addEventListener("change", () => selectFile(galleryInput));
  cameraInput.addEventListener("change", () => selectFile(cameraInput));
  remove.addEventListener("click", () => {
    if (disabled || processing) return;
    releaseObjectUrl();
    file = null;
    removed = Boolean(existingUrl);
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
    hasChanged: () => Boolean(file) || removed,
    isProcessing: () => processing,
    setDisabled(value) { disabled = value; render(); },
    reset(url = "") {
      version += 1;
      releaseObjectUrl();
      file = null;
      existingUrl = url || "";
      removed = false;
      processing = false;
      disabled = false;
      galleryInput.value = "";
      cameraInput.value = "";
      name.textContent = existingUrl ? "Capa atual" : "";
      details.textContent = "";
      render();
      onProcessing(false);
    },
  };
}
