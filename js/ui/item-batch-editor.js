import { prepareImageFile } from "./image-picker.js";

export function createItemBatchEditor({
  photoDialog,
  galleryInput,
  cameraInput,
  container,
  template,
  summary,
  emptyState,
  onChange,
  onFeedback,
}) {
  let entries = [];
  let nextId = 0;
  let generation = 0;
  let preparing = false;
  let locked = false;
  let expandedEntry = null;
  const expandedImage = photoDialog.querySelector("[data-photo-image]");
  const photoError = photoDialog.querySelector("[data-photo-error]");

  function clearExpandedPhoto() {
    expandedEntry = null;
    expandedImage.removeAttribute("src");
    expandedImage.alt = "";
    expandedImage.hidden = true;
    photoError.hidden = true;
  }

  function closePhoto() {
    photoDialog.close();
    clearExpandedPhoto();
  }

  photoDialog.querySelector("[data-photo-close]").addEventListener("click", closePhoto);
  photoDialog.addEventListener("cancel", (event) => {
    event.preventDefault();
    closePhoto();
  });
  photoDialog.addEventListener("close", () => {
    if (!photoDialog.open) clearExpandedPhoto();
  });
  expandedImage.addEventListener("error", () => {
    expandedImage.hidden = true;
    photoError.hidden = false;
  });

  function openPhoto(entry) {
    expandedEntry = entry;
    photoError.hidden = true;
    expandedImage.hidden = false;
    expandedImage.alt = entry.title.value.trim() || entry.image.alt;
    expandedImage.src = entry.previewUrl;
    photoDialog.showModal();
  }

  function update() {
    const count = entries.length;
    summary.textContent = count === 0 ? "Nenhuma foto selecionada"
      : `${count} ${count === 1 ? "brinquedo para salvar" : "brinquedos para salvar"}`;
    emptyState.hidden = count > 0;
    for (const input of [galleryInput, cameraInput]) {
      input.disabled = locked || preparing;
      for (const label of input.labels) {
        label.setAttribute("aria-disabled", String(input.disabled));
      }
    }
    entries.forEach((entry, index) => {
      entry.fieldset.disabled = locked;
      entry.index.textContent = `Brinquedo ${index + 1}`;
      entry.legend.textContent = `Dados do brinquedo ${index + 1}`;
      entry.remove.setAttribute("aria-label", `Remover foto do brinquedo ${index + 1}`);
    });
    onChange({ count, preparing });
  }

  function discard(entry) {
    if (expandedEntry === entry) {
      if (photoDialog.open) photoDialog.close();
      clearExpandedPhoto();
    }
    URL.revokeObjectURL(entry.previewUrl);
    entry.image.removeAttribute("src");
    entry.title.value = "";
    entry.price.value = "";
    entry.element.remove();
  }

  function remove(id, returnFocus = false) {
    const index = entries.findIndex((entry) => entry.id === id);
    if (index === -1) return;
    discard(entries[index]);
    entries.splice(index, 1);
    update();
    if (returnFocus) {
      const next = entries[index] || entries[index - 1];
      (next?.title || galleryInput).focus({ preventScroll: true });
    }
  }

  function append(prepared) {
    const id = `pending-item-${++nextId}`;
    const element = template.content.firstElementChild.cloneNode(true);
    const entry = {
      id,
      file: prepared.file,
      previewUrl: URL.createObjectURL(prepared.file),
      element,
      fieldset: element.querySelector("fieldset"),
      index: element.querySelector(".batch-item-index"),
      legend: element.querySelector("legend"),
      image: element.querySelector("img"),
      title: element.querySelector('[name="title"]'),
      price: element.querySelector('[name="price"]'),
      remove: element.querySelector(".batch-item-remove"),
      message: element.querySelector(".batch-item-message"),
    };
    element.dataset.pendingId = id;
    entry.image.src = entry.previewUrl;
    entry.image.alt = `Prévia de ${prepared.originalName}`;
    element.querySelector(".batch-item-file").textContent = prepared.originalName;
    element.querySelector(".batch-item-file-details").textContent = prepared.details;
    for (const [input, field] of [[entry.title, "title"], [entry.price, "price"]]) {
      input.id = `${id}-${field}`;
      input.name = `${id}-${field}`;
      input.closest(".field-group").querySelector("label").htmlFor = input.id;
      input.addEventListener("input", () => {
        input.setCustomValidity("");
        entry.message.hidden = true;
      });
    }
    entry.remove.addEventListener("click", () => {
      if (!locked) remove(id, true);
    });
    element.querySelector(".batch-item-photo-open").addEventListener("click", () => {
      openPhoto(entry);
    });
    entries.push(entry);
    container.append(element);
    update();
  }

  async function handleSelection(event) {
    const files = Array.from(event.target.files || []);
    event.target.value = "";
    if (locked || preparing || files.length === 0) return;

    const currentGeneration = generation;
    preparing = true;
    update();
    const errors = [];
    let added = 0;
    try {
      for (const [index, file] of files.entries()) {
        if (currentGeneration !== generation) return;
        onFeedback(`Preparando foto ${index + 1} de ${files.length}…`);
        try {
          const prepared = await prepareImageFile(file);
          if (currentGeneration !== generation) return;
          append(prepared);
          added += 1;
        } catch (error) {
          if (currentGeneration !== generation) return;
          errors.push(`${file.name}: ${error.message}`);
        }
      }
    } finally {
      if (currentGeneration === generation) {
        preparing = false;
        update();
        const message = `${added} ${added === 1 ? "foto adicionada" : "fotos adicionadas"}. Preencha nome e preço antes de salvar.`;
        onFeedback(errors.length ? `${message}\n${errors.join("\n")}` : message,
          errors.length ? "error" : "neutral");
      }
    }
  }

  function clear() {
    generation += 1;
    preparing = false;
    locked = false;
    entries.forEach(discard);
    entries = [];
    galleryInput.value = "";
    cameraInput.value = "";
    update();
  }

  function validate() {
    for (const entry of entries) {
      const title = entry.title.value.trim();
      entry.title.setCustomValidity(title.length < 2 || title.length > 160
        ? "Informe um nome entre 2 e 160 caracteres." : "");
      if (!entry.title.reportValidity() || !entry.price.reportValidity()) {
        return false;
      }
    }
    return true;
  }

  galleryInput.addEventListener("change", handleSelection);
  cameraInput.addEventListener("change", handleSelection);
  update();

  return {
    clear,
    validate,
    isPreparing: () => preparing,
    getItems: () => entries.map((entry) => ({
      id: entry.id,
      file: entry.file,
      title: entry.title.value.trim(),
      price: Number(entry.price.value),
    })),
    setLocked(value) {
      locked = value;
      update();
    },
    setItemMessage(id, message, variant = "neutral") {
      const entry = entries.find((current) => current.id === id);
      if (!entry) return;
      entry.message.textContent = message;
      entry.message.dataset.variant = variant;
      entry.message.hidden = !message;
    },
    markSaved: (id) => remove(id),
  };
}
