import { setButtonLoading, setBusyState } from "../ui/interaction-feedback.js";
import { isSupabaseConfigured } from "../config.js";
import { supabaseInitializationError } from "../supabase-client.js";
import { getCurrentSession } from "../services/auth-service.js";
import { deleteGiftList } from "../services/lists-service.js";
import {
  createGiftItem,
  deleteGiftItem,
  getGiftItems,
  getGiftListById,
  updateGiftItem,
  updateGiftItemStatus,
} from "../services/items-service.js";
import { removeToyImage, uploadToyImage } from "../services/storage-service.js";
import { createItemBatchEditor } from "../ui/item-batch-editor.js";
import { createAdminDialog } from "../ui/admin-dialog.js";
import { createItemImageEditor } from "../ui/item-image-editor.js";
import { createItemDraftStore } from "../storage/item-draft-store.js";

const listId = new URLSearchParams(window.location.search).get("id");
let currentList = null;
let currentItems = [];
let selectedItemId = null;
let isChangingItem = false;
let hasLoadedItems = false;
let itemsLoadVersion = 0;
let editingItemId = null;
let activeItemOptions = null;
let currentUserId = null;
let draftStore = null;
let draftSnapshot = null;
let isOpeningDraft = false;
let isDiscardingDraft = false;
let isClosingDraft = false;

const elements = {
  listName: document.querySelector("#list-name"),
  listDate: document.querySelector("#list-date"),
  feedback: document.querySelector("#admin-list-feedback"),
  management: document.querySelector("#list-management"),
  copyPublicLink: document.querySelector("#copy-public-link"),
  listOptions: document.querySelector("#list-options"),
  optionsToggle: document.querySelector("#list-options-toggle"),
  optionsMenu: document.querySelector("#list-options-menu"),
  shareFeedback: document.querySelector("#share-feedback"),
  shareLinkFallback: document.querySelector("#share-link-fallback"),
  openPublicList: document.querySelector("#open-public-list"),
  deleteList: document.querySelector("#delete-list"),
  form: document.querySelector("#new-item-form"),
  submit: document.querySelector("#new-item-submit"),
  galleryInput: document.querySelector("#gallery-image-input"),
  cameraInput: document.querySelector("#camera-image-input"),
  batchItems: document.querySelector("#batch-items"),
  batchTemplate: document.querySelector("#batch-item-template"),
  batchSummary: document.querySelector("#batch-items-summary"),
  batchEmpty: document.querySelector("#batch-items-empty"),
  draftStatus: document.querySelector("#batch-draft-status"),
  discardDraft: document.querySelector("#discard-item-draft"),
  retryDraft: document.querySelector("#retry-item-draft"),
  photoDialog: document.querySelector("#batch-photo-dialog"),
  itemDialog: document.querySelector("#new-item-dialog"),
  openItemDialog: document.querySelector("#open-new-item"),
  itemDialogFeedback: document.querySelector("#new-item-dialog-feedback"),
  itemsList: document.querySelector("#items-list"),
  itemsEmptyState: document.querySelector("#items-empty-state"),
  searchForm: document.querySelector("#item-search-form"),
  search: document.querySelector("#item-search"),
  resultsCount: document.querySelector("#item-results-count"),
  clearSearch: document.querySelector("#clear-item-search"),
  detailsDialog: document.querySelector("#item-details-dialog"),
  detailsTitle: document.querySelector("#item-details-title"),
  detailsImage: document.querySelector("#item-details-image"),
  detailsImageFallback: document.querySelector("#item-details-image-fallback"),
  detailsPrice: document.querySelector("#item-details-price"),
  detailsStatus: document.querySelector("#item-details-status"),
  detailsFeedback: document.querySelector("#item-details-feedback"),
  detailsToggleStatus: document.querySelector("#item-details-toggle-status"),
  editDialog: document.querySelector("#edit-item-dialog"),
  editForm: document.querySelector("#edit-item-form"),
  editFields: document.querySelector("#edit-item-fields"),
  editName: document.querySelector("#edit-item-name"),
  editPrice: document.querySelector("#edit-item-price"),
  editSubmit: document.querySelector("#edit-item-submit"),
  editFeedback: document.querySelector("#edit-item-feedback"),
  confirmationDialog: document.querySelector("#confirmation-dialog"),
  confirmationTitle: document.querySelector("#confirmation-title"),
  confirmationMessage: document.querySelector("#confirmation-message"),
  confirmationCancel: document.querySelector("#confirmation-cancel"),
  confirmationConfirm: document.querySelector("#confirmation-confirm"),
};

let feedbackTimeoutId = null;
let confirmationResolver = null;
let confirmationScrollPosition = 0;
let isSavingItem = false;

function setItemDialogFeedback(message, variant = "neutral") {
  elements.itemDialogFeedback.textContent = message;
  elements.itemDialogFeedback.hidden = !message;
  elements.itemDialogFeedback.dataset.variant = variant;
}

function setEditItemFeedback(message, variant = "neutral") {
  elements.editFeedback.textContent = message;
  elements.editFeedback.hidden = !message;
  elements.editFeedback.dataset.variant = variant;
}

const editImage = createItemImageEditor({
  root: document.querySelector("#edit-item-photo"),
  onFeedback: setEditItemFeedback,
  onProcessing: (processing) => { elements.editSubmit.disabled = isChangingItem || processing; },
});

const editItemDialog = createAdminDialog({
  dialog: elements.editDialog,
  initialFocus: elements.editName,
  canClose: () => !isChangingItem,
  onCloseBlocked: () => setEditItemFeedback("Aguarde a conclusão do salvamento para fechar."),
  getReturnFocus: () => [...elements.itemsList.querySelectorAll(".item-edit-button")]
    .find((button) => button.dataset.itemId === editingItemId) || elements.search,
  onClose: () => {
    editingItemId = null;
    elements.editForm.reset();
    elements.editFields.disabled = false;
    editImage.reset();
    setEditItemFeedback("");
  },
});

function openItemEditor(item, trigger) {
  if (isChangingItem || isSavingItem || elements.detailsDialog.open) return;
  closeItemOptions();
  closeListOptions();
  editingItemId = item.id;
  elements.editForm.reset();
  elements.editFields.disabled = false;
  elements.editName.value = item.title;
  elements.editPrice.value = item.price ?? "";
  editImage.reset(item.image_url);
  setEditItemFeedback("");
  editItemDialog.open(trigger);
}

function lockConfirmationBackgroundScroll() {
  if (document.body.classList.contains("admin-dialog-open")) return;
  confirmationScrollPosition = window.scrollY;
  document.body.style.setProperty(
    "--confirmation-scroll-offset",
    `-${confirmationScrollPosition}px`,
  );
  document.body.classList.add("confirmation-open");
}

function unlockConfirmationBackgroundScroll() {
  if (!document.body.classList.contains("confirmation-open")) return;

  document.body.classList.remove("confirmation-open");
  document.body.style.removeProperty("--confirmation-scroll-offset");
  window.scrollTo(0, confirmationScrollPosition);
}

function requestConfirmation({ title, message, confirmLabel }) {
  elements.confirmationTitle.textContent = title;
  elements.confirmationMessage.textContent = message;
  elements.confirmationConfirm.textContent = confirmLabel;
  elements.confirmationDialog.returnValue = "";
  elements.confirmationDialog.showModal();
  lockConfirmationBackgroundScroll();
  window.requestAnimationFrame(() => elements.confirmationCancel.focus());

  return new Promise((resolve) => {
    confirmationResolver = resolve;
  });
}

elements.confirmationCancel.addEventListener("click", () => {
  elements.confirmationDialog.close("cancel");
});

elements.confirmationConfirm.addEventListener("click", () => {
  elements.confirmationDialog.close("confirm");
});

elements.confirmationDialog.addEventListener("click", (event) => {
  if (event.target === elements.confirmationDialog) {
    elements.confirmationDialog.close("cancel");
  }
});

elements.confirmationDialog.addEventListener("close", () => {
  const isConfirmed = elements.confirmationDialog.returnValue === "confirm";
  const resolveConfirmation = confirmationResolver;

  confirmationResolver = null;
  unlockConfirmationBackgroundScroll();
  resolveConfirmation?.(isConfirmed);
});

function setFeedback(message, variant = "neutral", duration = 3000) {
  if (elements.editDialog.open) {
    setEditItemFeedback(message, variant);
    return;
  }
  if (elements.itemDialog.open) {
    setItemDialogFeedback(message, variant);
    return;
  }
  if (elements.detailsDialog.open) {
    setDetailsFeedback(message, variant);
    return;
  }

  const dismissFeedback = () => {
    if (feedbackTimeoutId) {
      clearTimeout(feedbackTimeoutId);
      feedbackTimeoutId = null;
    }

    delete elements.feedback.dataset.visible;

    window.setTimeout(() => {
      if (!elements.feedback.dataset.visible) {
        elements.feedback.replaceChildren();
        delete elements.feedback.dataset.variant;
      }
    }, 180);
  };

  if (feedbackTimeoutId) {
    clearTimeout(feedbackTimeoutId);
  }

  const feedbackMessage = document.createElement("span");
  const closeButton = document.createElement("button");

  feedbackMessage.textContent = message;
  closeButton.type = "button";
  closeButton.className = "feedback-close";
  closeButton.setAttribute("aria-label", "Fechar mensagem");
  closeButton.textContent = "×";
  closeButton.addEventListener("click", dismissFeedback);

  elements.feedback.replaceChildren(feedbackMessage, closeButton);
  elements.feedback.dataset.variant = variant;
  elements.feedback.dataset.visible = "true";

  if (duration > 0) {
    feedbackTimeoutId = window.setTimeout(dismissFeedback, duration);
  }
}


function formatDate(date) {
  return new Intl.DateTimeFormat("pt-BR", { dateStyle: "long" }).format(
    new Date(`${date}T12:00:00`),
  );
}

function formatPrice(price) {
  if (price === null || price === undefined) return "Preço não informado";

  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(price);
}

function getPublicListUrl(slug) {
  const url = new URL("./lista.html", window.location.href);
  url.searchParams.set("lista", slug);
  return url.href;
}

function isValidUuid(value) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value || "",
  );
}

function normalizeSearch(value) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("pt-BR").trim().replace(/\s+/g, " ");
}

function setDetailsFeedback(message, variant = "neutral") {
  elements.detailsFeedback.textContent = message;
  elements.detailsFeedback.hidden = !message;
  elements.detailsFeedback.dataset.variant = variant;
}

function getSelectedItem() {
  return currentItems.find((item) => item.id === selectedItemId);
}

function syncItemDetails() {
  const item = getSelectedItem();
  if (!item) return;
  elements.detailsTitle.textContent = item.title;
  elements.detailsPrice.textContent = formatPrice(item.price);
  elements.detailsStatus.textContent = item.status === "sold" ? "Comprado" : "Disponível";
  elements.detailsStatus.dataset.status = item.status;
  if (elements.detailsImage.getAttribute("src") !== item.image_url &&
      elements.detailsImage.dataset.source !== item.image_url) {
    elements.detailsImage.dataset.source = item.image_url;
    elements.detailsImage.src = item.image_url;
    elements.detailsImage.hidden = false;
    elements.detailsImageFallback.hidden = true;
  }
  elements.detailsImage.alt = `Foto de ${item.title}`;
  if (!isChangingItem) {
    const label = item.status === "sold" ? "Marcar disponível" : "Marcar comprado";
    elements.detailsToggleStatus.textContent = label;
    elements.detailsToggleStatus.dataset.defaultLabel = label;
  }
}

const detailsDialog = createAdminDialog({
  dialog: elements.detailsDialog,
  initialFocus: elements.detailsDialog.querySelector(".admin-dialog-close"),
  canClose: () => !isChangingItem && !confirmationResolver,
  onCloseBlocked: () => setDetailsFeedback("Aguarde a conclusão da operação para fechar."),
  getReturnFocus: () => [...elements.itemsList.querySelectorAll(".item-management-card")]
    .find((button) => button.dataset.itemId === selectedItemId) || elements.search,
  onClose: () => {
    selectedItemId = null;
    elements.detailsImage.removeAttribute("src");
    delete elements.detailsImage.dataset.source;
    elements.detailsImage.alt = "";
    setDetailsFeedback("");
  },
});

function openItemDetails(item, trigger) {
  if (isChangingItem) return;
  closeItemOptions();
  closeListOptions();
  selectedItemId = item.id;
  setDetailsFeedback("");
  syncItemDetails();
  detailsDialog.open(trigger);
}

elements.detailsImage.addEventListener("error", () => {
  elements.detailsImage.hidden = true;
  elements.detailsImage.removeAttribute("src");
  elements.detailsImageFallback.hidden = false;
});

function closeItemOptions(returnFocus = false) {
  if (!activeItemOptions) return;
  const { toggle, menu, entry } = activeItemOptions;
  menu.hidden = true;
  toggle.setAttribute("aria-expanded", "false");
  delete entry.dataset.optionsOpen;
  activeItemOptions = null;
  if (returnFocus && toggle.isConnected) toggle.focus({ preventScroll: true });
}

function createItemOptions(item, entry) {
  const container = document.createElement("div");
  const toggle = document.createElement("button");
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  const menu = document.createElement("div");
  const edit = document.createElement("button");
  const remove = document.createElement("button");
  container.className = "item-card-options";
  toggle.type = "button";
  toggle.className = "item-edit-button";
  toggle.dataset.itemId = item.id;
  toggle.title = "Editar ou excluir brinquedo";
  toggle.setAttribute("aria-label", `Opções de ${item.title}`);
  toggle.setAttribute("aria-expanded", "false");
  toggle.setAttribute("aria-controls", `item-actions-${item.id}`);
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "1.7");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  svg.setAttribute("aria-hidden", "true");
  path.setAttribute("d", "m15 5 4 4M4 20l4-1L20 7a2.8 2.8 0 0 0-4-4L4 15v5Z");
  svg.append(path);
  toggle.append(svg);
  menu.id = `item-actions-${item.id}`;
  menu.className = "item-action-menu";
  menu.hidden = true;
  menu.setAttribute("role", "group");
  menu.setAttribute("aria-label", `Ações de ${item.title}`);
  edit.type = "button";
  edit.textContent = "Editar";
  edit.setAttribute("aria-haspopup", "dialog");
  edit.setAttribute("aria-controls", "edit-item-dialog");
  remove.type = "button";
  remove.textContent = "Excluir";
  remove.setAttribute("aria-haspopup", "dialog");
  remove.setAttribute("aria-controls", "confirmation-dialog");
  toggle.addEventListener("click", () => {
    if (isChangingItem || isSavingItem) return;
    const wasOpen = !menu.hidden;
    closeItemOptions();
    closeListOptions();
    if (wasOpen) return;
    delete menu.dataset.below;
    delete menu.dataset.alignStart;
    menu.hidden = false;
    const bounds = menu.getBoundingClientRect();
    if (bounds.top < 8) menu.dataset.below = "true";
    if (bounds.left < 8) menu.dataset.alignStart = "true";
    toggle.setAttribute("aria-expanded", "true");
    entry.dataset.optionsOpen = "true";
    activeItemOptions = { container, toggle, menu, entry };
    edit.focus({ preventScroll: true });
  });
  edit.addEventListener("click", () => openItemEditor(item, toggle));
  remove.addEventListener("click", () => {
    closeItemOptions();
    removeItem(item, toggle);
  });
  menu.append(edit, remove);
  container.append(toggle, menu);
  return container;
}

document.addEventListener("pointerdown", (event) => {
  if (activeItemOptions && !activeItemOptions.container.contains(event.target)) closeItemOptions();
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && activeItemOptions) {
    event.preventDefault();
    closeItemOptions(true);
  }
});
window.addEventListener("scroll", () => closeItemOptions(), { passive: true });

function createItemCard(item) {
  const listItem = document.createElement("li");
  const card = document.createElement("button");
  const media = document.createElement("span");
  const image = document.createElement("img");
  const fallback = document.createElement("span");
  const content = document.createElement("span");
  const title = document.createElement("span");
  const price = document.createElement("span");
  const status = document.createElement("span");

  listItem.className = "item-management-entry";
  card.type = "button";
  card.className = "item-management-card";
  card.dataset.itemId = item.id;
  card.dataset.status = item.status;
  card.setAttribute("aria-label", `Gerenciar presente: ${item.title}. ${formatPrice(item.price)}. ${item.status === "sold" ? "Comprado" : "Disponível"}.`);
  card.setAttribute("aria-haspopup", "dialog");
  card.setAttribute("aria-controls", "item-details-dialog");
  media.className = "item-management-media";
  image.src = item.image_url;
  image.alt = `Foto de ${item.title}`;
  image.loading = "lazy";
  fallback.className = "item-management-image-fallback";
  fallback.textContent = "Foto indisponível";
  fallback.hidden = true;
  image.addEventListener("error", () => {
    image.hidden = true;
    image.removeAttribute("src");
    fallback.hidden = false;
  }, { once: true });
  title.className = "item-management-title";
  title.textContent = item.title;
  price.className = "item-price";
  price.textContent = formatPrice(item.price);
  status.className = "status-badge";
  status.dataset.status = item.status;
  status.textContent = item.status === "sold" ? "Comprado" : "Disponível";
  content.className = "item-management-content";
  content.append(status, title, price);
  media.append(image, fallback);
  card.append(media, content);
  card.addEventListener("click", () => openItemDetails(item, card));
  listItem.append(card, createItemOptions(item, listItem));
  return listItem;
}

function renderItems(items) {
  closeItemOptions();
  currentItems = items;
  const query = normalizeSearch(elements.search.value);
  const visibleItems = items.filter((item) => normalizeSearch(item.title).includes(query));
  elements.itemsList.replaceChildren(...visibleItems.map(createItemCard));
  elements.itemsEmptyState.hidden = visibleItems.length > 0;
  elements.clearSearch.hidden = !query;
  const totalLabel = items.length === 1 ? "presente" : "presentes";
  elements.resultsCount.textContent = query
    ? `${visibleItems.length} de ${items.length} ${totalLabel}`
    : `${items.length} ${totalLabel}`;
  if (visibleItems.length === 0) {
    elements.itemsEmptyState.textContent = items.length === 0
      ? "Nenhum brinquedo cadastrado ainda. Comece em “Adicionar”."
      : "Nenhum presente encontrado. Tente outro nome ou limpe a busca.";
  }
  if (elements.detailsDialog.open) syncItemDetails();
}

async function loadItems() {
  const version = ++itemsLoadVersion;
  elements.itemsList.setAttribute("aria-busy", "true");
  elements.itemsEmptyState.setAttribute("aria-busy", "true");
  if (!hasLoadedItems) {
    elements.itemsEmptyState.hidden = false;
    elements.itemsEmptyState.textContent = "Carregando brinquedos…";
  }
  try {
    const items = await getGiftItems(currentList.id);
    if (version !== itemsLoadVersion) return;
    hasLoadedItems = true;
    elements.search.disabled = false;
    renderItems(items);
  } catch (error) {
    if (version !== itemsLoadVersion) return;
    renderItems(currentItems);
    if (!hasLoadedItems && currentItems.length === 0) {
      elements.resultsCount.textContent = "";
      elements.itemsEmptyState.textContent = "Não foi possível carregar os brinquedos. Recarregue a página para tentar novamente.";
    }
    setFeedback(
      "Não foi possível atualizar a lista. Recarregue a página para tentar novamente.",
      "error",
    );
  } finally {
    if (version === itemsLoadVersion) {
      elements.itemsList.setAttribute("aria-busy", "false");
      elements.itemsEmptyState.setAttribute("aria-busy", "false");
    }
  }
}

async function toggleItemStatus(item, button) {
  if (isChangingItem) return;
  isChangingItem = true;
  elements.detailsDialog.setAttribute("aria-busy", "true");
  setButtonLoading(button, true, "Salvando…");
  setDetailsFeedback("Atualizando a disponibilidade…");
  let updated = false;
  try {
    const updatedItem = await updateGiftItemStatus(item.id, item.status === "sold" ? "available" : "sold");
    currentItems = currentItems.map((currentItem) =>
      currentItem.id === updatedItem.id ? { ...currentItem, status: updatedItem.status } : currentItem,
    );
    itemsLoadVersion += 1;
    renderItems(currentItems);
    setFeedback("Status do brinquedo atualizado.", "success");
    updated = true;
  } catch (error) {
    setFeedback("Não foi possível atualizar o status. Tente novamente.", "error");
  } finally {
    isChangingItem = false;
    elements.detailsDialog.removeAttribute("aria-busy");
    setButtonLoading(button, false);
    syncItemDetails();
  }
  if (updated) await loadItems();
}

async function removeItem(item, button) {
  if (isChangingItem) return;
  isChangingItem = true;
  const isConfirmed = await requestConfirmation({
    title: "Remover brinquedo?",
    message: `Remover “${item.title}” da lista? Essa ação não poderá ser desfeita.`,
    confirmLabel: "Remover brinquedo",
  });
  if (!isConfirmed) {
    isChangingItem = false;
    if (button.isConnected) button.focus({ preventScroll: true });
    return;
  }

  button.disabled = true;
  button.setAttribute("aria-busy", "true");
  setFeedback("Removendo o brinquedo…");
  let removed = false;
  try {
    await deleteGiftItem(item.id);
    currentItems = currentItems.filter((currentItem) => currentItem.id !== item.id);
    itemsLoadVersion += 1;
    let message = "Brinquedo e foto removidos.";
    let variant = "success";
    try {
      await removeToyImage(item.image_path);
    } catch (storageError) {
      message = "O brinquedo foi removido, mas a foto não pôde ser apagada do Storage.";
      variant = "error";
    }
    renderItems(currentItems);
    elements.search.focus({ preventScroll: true });
    setFeedback(message, variant);
    removed = true;
  } catch (error) {
    setFeedback("Não foi possível remover o brinquedo. Tente novamente.", "error");
  } finally {
    isChangingItem = false;
    button.disabled = false;
    button.removeAttribute("aria-busy");
  }
  if (removed) await loadItems();
}

elements.editForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (isChangingItem || editImage.isProcessing() || !editingItemId) return;
  const item = currentItems.find((current) => current.id === editingItemId);
  if (!item || !elements.editForm.reportValidity()) return;
  const title = elements.editName.value.trim();
  const rawPrice = elements.editPrice.value.trim();
  const price = rawPrice === "" ? null : Number(rawPrice);
  if (title.length < 2 || title.length > 160) {
    setEditItemFeedback("Informe um nome entre 2 e 160 caracteres.", "error");
    elements.editName.focus();
    return;
  }
  if (price !== null && (!Number.isFinite(price) || price < 0 || price > 99999999.99 ||
      Math.abs(price * 100 - Math.round(price * 100)) > 0.000001)) {
    setEditItemFeedback("Informe um preço válido com até duas casas decimais.", "error");
    elements.editPrice.focus();
    return;
  }

  isChangingItem = true;
  elements.editFields.disabled = true;
  editImage.setLocked(true);
  elements.editForm.setAttribute("aria-busy", "true");
  setButtonLoading(elements.editSubmit, true, "Salvando…");
  setEditItemFeedback("Salvando as alterações…");
  let uploadedImage = null;
  let uploading = false;
  try {
    const changes = { title, price };
    if (editImage.getFile()) {
      uploading = true;
      uploadedImage = await uploadToyImage(currentList.id, editImage.getFile());
      uploading = false;
      changes.imageUrl = uploadedImage.publicUrl;
      changes.imagePath = uploadedImage.path;
    }
    const updatedItem = await updateGiftItem(item.id, changes);
    let warning = "";
    if (uploadedImage && item.image_path && item.image_path !== uploadedImage.path) {
      try {
        await removeToyImage(item.image_path);
      } catch {
        warning = "O brinquedo foi atualizado, mas a foto anterior não pôde ser apagada do armazenamento.";
      }
    }
    currentItems = currentItems.map((current) => current.id === updatedItem.id ? updatedItem : current);
    itemsLoadVersion += 1;
    renderItems(currentItems);
    editItemDialog.close("saved");
    const hiddenBySearch = !normalizeSearch(updatedItem.title).includes(normalizeSearch(elements.search.value));
    const message = warning || "Brinquedo atualizado com sucesso.";
    setFeedback(hiddenBySearch ? `${message} Limpe a busca para ver o brinquedo.` : message,
      warning ? "error" : "success", warning ? 8000 : 5000);
  } catch (error) {
    let message = uploading ? "Não foi possível enviar a foto. Verifique sua conexão e tente novamente."
      : "Não foi possível salvar as alterações. Tente novamente.";
    if (uploadedImage) {
      try {
        await removeToyImage(uploadedImage.path);
      } catch {
        message += " A foto enviada também não pôde ser apagada; pode haver um arquivo órfão.";
      }
    }
    setEditItemFeedback(message, "error");
  } finally {
    isChangingItem = false;
    elements.editFields.disabled = false;
    editImage.setLocked(false);
    elements.editForm.removeAttribute("aria-busy");
    setButtonLoading(elements.editSubmit, false);
  }
});

elements.detailsToggleStatus.addEventListener("click", () => {
  const item = getSelectedItem();
  if (item) toggleItemStatus(item, elements.detailsToggleStatus);
});

elements.searchForm.addEventListener("submit", (event) => event.preventDefault());
elements.search.addEventListener("input", () => renderItems(currentItems));
elements.clearSearch.addEventListener("click", () => {
  elements.search.value = "";
  renderItems(currentItems);
  elements.search.focus({ preventScroll: true });
});

async function removeList() {
  const isConfirmed = await requestConfirmation({
    title: "Excluir lista?",
    message: `Excluir permanentemente a lista de “${currentList.child_name}”, todos os brinquedos e as fotos vinculadas? Essa ação não poderá ser desfeita.`,
    confirmLabel: "Excluir lista",
  });

  if (!isConfirmed) return;

  setButtonLoading(elements.deleteList, true, "Excluindo…");
  setFeedback("Excluindo a lista e seus brinquedos…");

  try {
    const items = await getGiftItems(currentList.id);
    const deletedList = await deleteGiftList(currentList.id);
    const imagePaths = [...new Set([
      ...items.map((item) => item.image_path), deletedList.cover_image_path,
    ].filter(Boolean))];
    const removals = await Promise.allSettled(
      imagePaths.map((path) => removeToyImage(path)),
    );
    const failedRemovals = removals.filter((result) => result.status === "rejected");
    let draftRemovalFailed = false;
    try {
      await draftStore.save([]);
      await draftStore.flush();
      draftSnapshot = [];
    } catch { draftRemovalFailed = true; }

    if (failedRemovals.length > 0 || draftRemovalFailed) {
      const photoLabel = failedRemovals.length === 1 ? "foto" : "fotos";
      elements.management.hidden = true;
      elements.listDate.textContent = "A lista e seus brinquedos foram excluídos.";
      setFeedback(
        `A lista foi excluída.${failedRemovals.length ? ` ${failedRemovals.length} ${photoLabel} não puderam ser apagadas do Storage; pode haver arquivos órfãos.` : ""}${draftRemovalFailed ? " O rascunho local não pôde ser apagado deste aparelho." : ""} Volte para as listas.`,
        "error",
      );
      return;
    }

    setFeedback("Lista e fotos excluídas com sucesso. Voltando para as listas…", "success");
    window.location.replace("./admin.html");
  } catch (error) {
    console.error("Não foi possível excluir a lista.", error);
    setFeedback(
      "Não foi possível excluir a lista. Tente novamente.",
      "error",
    );
    setButtonLoading(elements.deleteList, false);
  }
}

function showDraftState() {
  const state = draftStore?.getState();
  const hasDraft = Boolean(draftSnapshot?.length);
  elements.discardDraft.hidden = !hasDraft;
  elements.discardDraft.disabled = isSavingItem || isOpeningDraft || isDiscardingDraft;
  elements.retryDraft.hidden = state?.phase !== "error";
  elements.retryDraft.disabled = isSavingItem || isOpeningDraft || isDiscardingDraft;
  elements.draftStatus.dataset.variant = state?.phase === "error" ? "error" : "neutral";
  elements.draftStatus.textContent = state?.phase === "error"
    ? "Não foi possível guardar o rascunho neste aparelho. Mantenha esta tela aberta e tente novamente ou salve os brinquedos."
    : state?.phase === "pending" ? "Guardando rascunho…"
      : hasDraft && state?.phase === "saved" ? "Rascunho salvo neste aparelho."
        : hasDraft ? "Rascunho recuperado neste aparelho." : "";
}

function saveDraftSnapshot(entries) {
  draftSnapshot = entries;
  draftStore?.save(entries);
  showDraftState();
}

async function confirmDraftAccount() {
  const session = await getCurrentSession();
  if (!session || session.user.id !== currentUserId) {
    batchEditor.clear();
    window.location.replace("./admin.html");
    return false;
  }
  return true;
}

const batchEditor = createItemBatchEditor({
  photoDialog: elements.photoDialog,
  galleryInput: elements.galleryInput,
  cameraInput: elements.cameraInput,
  container: elements.batchItems,
  template: elements.batchTemplate,
  summary: elements.batchSummary,
  emptyState: elements.batchEmpty,
  onFeedback: setItemDialogFeedback,
  onDraftChange: saveDraftSnapshot,
  onChange: ({ count, preparing }) => {
    if (isSavingItem || isOpeningDraft || isDiscardingDraft || isClosingDraft) {
      elements.submit.disabled = true;
      return;
    }
    elements.submit.disabled = preparing || count === 0;
    elements.submit.textContent = count === 1 ? "Salvar brinquedo" : "Salvar brinquedos";
  },
});

async function finishClosingDraft() {
  if (isClosingDraft) return;
  isClosingDraft = true;
  batchEditor.stopPreparation();
  batchEditor.setLocked(true);
  try {
    await draftStore.flush();
    itemDialog.close("closed");
  } catch {
    showDraftState();
    setItemDialogFeedback("O rascunho ainda não foi guardado. Tente guardar novamente ou salve os brinquedos antes de sair.", "error");
  } finally {
    isClosingDraft = false;
    batchEditor.setLocked(false);
  }
}

function canCloseItemDialog() {
  return !isSavingItem && !isOpeningDraft && !isDiscardingDraft && !isClosingDraft && !confirmationResolver &&
    !elements.photoDialog.open && !["pending", "error"].includes(draftStore?.getState().phase);
}

function onItemCloseBlocked() {
  if (elements.photoDialog.open || confirmationResolver || isOpeningDraft || isDiscardingDraft) return;
  if (isSavingItem) setItemDialogFeedback("Aguarde a conclusão do envio para fechar.");
  else finishClosingDraft();
}

const itemDialog = createAdminDialog({
  dialog: elements.itemDialog,
  initialFocus: elements.itemDialog.querySelector(".admin-dialog-close"),
  canClose: canCloseItemDialog,
  onCloseBlocked: onItemCloseBlocked,
  onClose: () => {
    elements.form.reset();
    batchEditor.clear();
    setItemDialogFeedback("");
  },
});

document.addEventListener("keydown", (event) => {
  // Controles desabilitados podem tirar o foco do diálogo durante o envio.
  if (event.key !== "Escape" || !elements.itemDialog.open || elements.photoDialog.open ||
      elements.confirmationDialog.open || canCloseItemDialog()) return;
  event.preventDefault();
  event.stopPropagation();
  onItemCloseBlocked();
}, true);

elements.openItemDialog.addEventListener("click", async () => {
  if (isSavingItem || isOpeningDraft || !draftStore) return;
  isOpeningDraft = true;
  elements.openItemDialog.disabled = true;
  closeListOptions();
  setItemDialogFeedback("");
  try {
    if (!await confirmDraftAccount()) return;
    let invalidCount = 0;
    if (draftSnapshot === null) {
      const recovered = await draftStore.load();
      draftSnapshot = recovered.entries;
      invalidCount = recovered.invalidCount;
    }
    batchEditor.restore(draftSnapshot);
    itemDialog.open(elements.openItemDialog);
    if (invalidCount) setItemDialogFeedback("Parte do rascunho estava danificada e não pôde ser recuperada. As fotos válidas foram mantidas.", "error");
    if (draftSnapshot.length) {
      try {
        const confirmed = await getGiftItems(currentList.id);
        const confirmedById = new Map(confirmed.map((item) => [item.id, item]));
        for (const item of [...draftSnapshot]) {
          const savedItem = confirmedById.get(item.id);
          if (!savedItem) continue;
          if (item.attempt?.image && item.attempt.image.path !== savedItem.image_path) {
            try { await removeToyImage(item.attempt.image.path); }
            catch { setItemDialogFeedback("Um brinquedo já estava salvo, mas uma foto de outra tentativa não pôde ser apagada do armazenamento.", "error"); }
          }
          batchEditor.markSaved(item.id);
        }
        currentItems = confirmed;
        itemsLoadVersion += 1;
        renderItems(currentItems);
      } catch {
        setItemDialogFeedback("Rascunho recuperado. Não foi possível conferir os envios anteriores; vamos verificar antes de salvar.", "error");
      }
    }
    showDraftState();
  } catch {
    setFeedback("Não foi possível recuperar o rascunho do aparelho. Tente abrir novamente; os dados guardados não foram apagados.", "error", 0);
  } finally {
    isOpeningDraft = false;
    elements.openItemDialog.disabled = false;
    batchEditor.setLocked(false);
    showDraftState();
  }
});

elements.retryDraft.addEventListener("click", () => {
  if (!isSavingItem && !isDiscardingDraft) saveDraftSnapshot(batchEditor.exportDraft());
});

elements.discardDraft.addEventListener("click", async () => {
  if (isSavingItem || isDiscardingDraft || confirmationResolver) return;
  isDiscardingDraft = true;
  batchEditor.setLocked(true);
  showDraftState();
  try {
    const confirmed = await requestConfirmation({
      title: "Descartar rascunho?",
      message: "Apagar as fotos, nomes e preços ainda não salvos desta lista neste aparelho? Os brinquedos já salvos continuam na lista.",
      confirmLabel: "Descartar rascunho",
    });
    if (!confirmed) return;
    batchEditor.stopPreparation();
    await draftStore.save([]);
    await draftStore.flush();
    draftSnapshot = [];
    batchEditor.clear();
    setItemDialogFeedback("Rascunho descartado.");
  } catch {
    setItemDialogFeedback("Não foi possível apagar o rascunho do aparelho. Seu preenchimento continua nesta tela.", "error");
  } finally {
    isDiscardingDraft = false;
    batchEditor.setLocked(false);
    showDraftState();
  }
});

window.addEventListener("beforeunload", (event) => {
  if (isSavingItem || (draftSnapshot?.length && ["pending", "error"].includes(draftStore?.getState().phase))) {
    event.preventDefault();
    event.returnValue = "";
  }
});

elements.form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (isSavingItem || isOpeningDraft || isDiscardingDraft || isClosingDraft || batchEditor.isPreparing() || !currentList) return;
  if (!batchEditor.validate()) return;
  const items = batchEditor.getItems();
  if (items.length === 0) {
    setItemDialogFeedback("Escolha ou tire as fotos antes de salvar.", "error");
    return;
  }

  saveDraftSnapshot(batchEditor.exportDraft());
  let savedCount = 0;
  let failedCount = 0;
  let cleanupWarnings = 0;
  let hiddenBySearch = false;
  let confirmedById = new Map();
  isSavingItem = true;
  setBusyState(elements.submit, true);
  batchEditor.setLocked(true);
  showDraftState();
  elements.form.setAttribute("aria-busy", "true");
  elements.submit.disabled = true;

  function updateSaveProgress() {
    elements.submit.textContent = `Salvando… ${savedCount}/${items.length}`;
    const failures = failedCount > 0
      ? ` ${failedCount} ${failedCount === 1 ? "brinquedo precisa" : "brinquedos precisam"} de nova tentativa.` : "";
    setItemDialogFeedback(`${savedCount} de ${items.length} brinquedos salvos.${failures} Aguarde a conclusão do envio.`);
  }

  async function rememberAttempt(item, attempt) {
    batchEditor.setAttempt(item.id, attempt);
    try { await draftStore.flush(); } catch { showDraftState(); }
  }

  async function acceptSaved(item, savedItem, uploadedImage = null) {
    if (uploadedImage && uploadedImage.path !== savedItem.image_path) {
      try { await removeToyImage(uploadedImage.path); } catch { cleanupWarnings += 1; }
    }
    confirmedById.set(savedItem.id, savedItem);
    batchEditor.markSaved(item.id);
    currentItems = [savedItem, ...currentItems.filter((current) => current.id !== savedItem.id)];
    itemsLoadVersion += 1;
    savedCount += 1;
    hiddenBySearch ||= !normalizeSearch(savedItem.title).includes(normalizeSearch(elements.search.value));
    updateSaveProgress();
  }

  let nextItemIndex = 0;
  async function saveNextItems() {
    while (nextItemIndex < items.length) {
      const item = items[nextItemIndex++];
      if (confirmedById.has(item.id)) {
        await acceptSaved(item, confirmedById.get(item.id), item.attempt?.image);
        continue;
      }
      let uploadedImage = item.attempt?.image || null;
      let inserting = false;
      let savedItem;
      try {
        if (!uploadedImage) {
          batchEditor.setItemMessage(item.id, "Enviando foto…");
          await rememberAttempt(item, { phase: "uploading", image: null });
          uploadedImage = await uploadToyImage(currentList.id, item.file);
        }
        await rememberAttempt(item, { phase: "saving", image: uploadedImage });
        batchEditor.setItemMessage(item.id, "Salvando brinquedo…");
        inserting = true;
        savedItem = await createGiftItem({
          id: item.id,
          listId: currentList.id,
          title: item.title,
          price: item.price,
          imageUrl: uploadedImage.publicUrl,
          imagePath: uploadedImage.path,
        });
      } catch (error) {
        let message = "Não foi possível enviar esta foto. Tente novamente.";
        if (inserting) {
          let checked = false;
          try {
            const confirmed = await getGiftItems(currentList.id);
            savedItem = confirmed.find((current) => current.id === item.id);
            checked = true;
          } catch { /* Sem confirmação, a foto pode pertencer a uma gravação concluída. */ }
          if (savedItem) {
            await acceptSaved(item, savedItem, uploadedImage);
            continue;
          }
          const definitiveFailure = checked && /^[0-9A-Z]{5}$/.test(error.code || "") &&
            error.code !== "23505" && error.code !== "40003" && !error.code.startsWith("08");
          message = "Não foi possível confirmar este brinquedo. O rascunho foi mantido para conferir e tentar novamente.";
          if (definitiveFailure) {
            message = "Não foi possível salvar este brinquedo. Tente novamente.";
            try {
              await removeToyImage(uploadedImage.path);
              uploadedImage = null;
            } catch {
              message += " A foto enviada não pôde ser apagada do Storage.";
            }
          }
        }
        await rememberAttempt(item, uploadedImage ? { phase: "uncertain", image: uploadedImage } : null);
        failedCount += 1;
        batchEditor.setItemMessage(item.id, message, "error");
        updateSaveProgress();
        continue;
      }
      await acceptSaved(item, savedItem, uploadedImage);
    }
  }

  try {
    if (!await confirmDraftAccount()) return;
    try { await draftStore.flush(); } catch { showDraftState(); }
    setItemDialogFeedback("Conferindo os brinquedos já salvos…");
    try {
      const confirmed = await getGiftItems(currentList.id);
      confirmedById = new Map(confirmed.map((item) => [item.id, item]));
    } catch {
      setItemDialogFeedback("Não foi possível conferir os envios anteriores. Verifique a conexão e tente salvar novamente; seu preenchimento foi mantido.", "error");
      return;
    }
    for (const item of items) batchEditor.setItemMessage(item.id, "Aguardando envio…");
    updateSaveProgress();
    await Promise.all(Array.from({ length: Math.min(3, items.length) }, () => saveNextItems()));
    try { await draftStore.flush(); } catch { showDraftState(); }

    if (savedCount > 0) {
      renderItems(currentItems);
      await loadItems();
    }
    if (failedCount > 0) {
      const saved = savedCount === 1 ? "1 brinquedo salvo." : `${savedCount} brinquedos salvos.`;
      const remaining = failedCount === 1 ? "1 não foi salvo." : `${failedCount} não foram salvos.`;
      const warning = cleanupWarnings ? " Uma foto de outra tentativa não pôde ser apagada do armazenamento." : "";
      setItemDialogFeedback(`${saved} ${remaining} Confira os itens restantes e tente novamente.${warning}`, "error");
    } else {
      itemDialog.close("saved");
      const message = savedCount === 1 ? "Brinquedo salvo com sucesso." : `${savedCount} brinquedos salvos com sucesso.`;
      const warning = cleanupWarnings ? " Uma foto de uma tentativa anterior não pôde ser apagada do armazenamento." : "";
      setFeedback(`${message}${hiddenBySearch ? " Limpe a busca para ver todos." : ""}${warning}`,
        warning ? "error" : "success", warning ? 8000 : 5000);
    }
  } catch {
    setItemDialogFeedback("Não foi possível concluir o envio. Seu preenchimento foi mantido; confira a conexão e tente novamente.", "error");
  } finally {
    isSavingItem = false;
    setBusyState(elements.submit, false);
    elements.form.removeAttribute("aria-busy");
    batchEditor.setLocked(false);
    showDraftState();
  }
});

function closeListOptions(returnFocus = false) {
  elements.optionsMenu.hidden = true;
  elements.optionsToggle.setAttribute("aria-expanded", "false");
  if (returnFocus) elements.optionsToggle.focus({ preventScroll: true });
}

elements.optionsToggle.addEventListener("click", () => {
  const opening = elements.optionsMenu.hidden;
  elements.optionsMenu.hidden = !opening;
  elements.optionsToggle.setAttribute("aria-expanded", String(opening));
  if (opening) {
    elements.shareFeedback.hidden = true;
    elements.shareLinkFallback.hidden = true;
    elements.openPublicList.focus();
  }
});

document.addEventListener("pointerdown", (event) => {
  if (!elements.listOptions.contains(event.target)) closeListOptions();
});

elements.listOptions.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !elements.optionsMenu.hidden) {
    event.preventDefault();
    closeListOptions(true);
  }
});

elements.listOptions.addEventListener("focusout", (event) => {
  // No toque, o foco pode se perder sem outro alvo antes de o clique ocorrer.
  const nextFocusedElement = event.relatedTarget;
  if (nextFocusedElement && !elements.copyPublicLink.disabled && !elements.listOptions.contains(nextFocusedElement)) {
    closeListOptions();
  }
});

elements.copyPublicLink.addEventListener("click", async () => {
  if (elements.copyPublicLink.disabled || !currentList) return;
  const publicUrl = getPublicListUrl(currentList.public_slug);
  const hasNativeShare = typeof navigator.share === "function";
  setButtonLoading(elements.copyPublicLink, true, hasNativeShare ? "Compartilhando…" : "Copiando…");
  elements.shareFeedback.hidden = false;
  elements.shareFeedback.textContent = hasNativeShare ? "Abrindo as opções de compartilhamento…" : "Copiando o link…";
  elements.shareLinkFallback.hidden = true;

  try {
    if (hasNativeShare) {
      try {
        await navigator.share({
          title: `Lista de presentes de ${currentList.child_name} | Happy Kids`,
          url: publicUrl,
        });
        closeListOptions(true);
        return;
      } catch (error) {
        if (error.name === "AbortError") {
          elements.shareFeedback.textContent = "Compartilhamento cancelado.";
          return;
        }
      }
    }

    await navigator.clipboard.writeText(publicUrl);
    elements.shareFeedback.textContent = "Link copiado! Agora é só enviar aos convidados.";
  } catch (error) {
    elements.shareFeedback.textContent = "Copie o endereço abaixo para compartilhar a lista.";
    elements.shareLinkFallback.value = publicUrl;
    elements.shareLinkFallback.hidden = false;
    if (!elements.optionsMenu.hidden) {
      elements.shareLinkFallback.focus();
      elements.shareLinkFallback.select();
    }
  } finally {
    setButtonLoading(elements.copyPublicLink, false);
    if (!elements.optionsMenu.hidden && elements.shareLinkFallback.hidden) elements.copyPublicLink.focus();
  }
});

elements.deleteList.addEventListener("click", () => {
  closeListOptions(true);
  removeList();
});

elements.openPublicList.addEventListener("click", () => {
  window.setTimeout(() => closeListOptions(true), 0);
});

async function initialize() {
  if (!isSupabaseConfigured()) {
    setFeedback("Configure o Supabase antes de gerenciar uma lista.", "error");
    return;
  }

  if (supabaseInitializationError) {
    elements.listName.textContent = "Lista indisponível";
    elements.listDate.textContent = "Verifique sua conexão e recarregue a página.";
    setFeedback(
      "Não foi possível iniciar a conexão. Verifique sua internet e recarregue a página.",
      "error",
      0,
    );
    return;
  }

  if (!isValidUuid(listId)) {
    setFeedback("Esta lista não é válida. Volte e escolha uma lista existente.", "error");
    return;
  }

  try {
    const session = await getCurrentSession();
    if (!session) {
      window.location.replace("./admin.html");
      return;
    }

    currentUserId = session.user.id;
    if (!currentUserId) throw new Error("A sessão não possui identificação da conta.");
    draftStore = createItemDraftStore(currentUserId, listId, showDraftState);
    currentList = await getGiftListById(listId);
    elements.listName.textContent = `Lista de ${currentList.child_name}`;
    elements.listDate.textContent = `Evento: ${formatDate(currentList.event_date)}`;
    elements.openPublicList.href = getPublicListUrl(currentList.public_slug);
    elements.openPublicList.hidden = false;
    elements.management.hidden = false;
    setFeedback("Lista carregada.", "success");
    await loadItems();
  } catch (error) {
    setFeedback(
      "Não foi possível abrir esta lista. Confirme que sua conta é uma vendedora autorizada.",
      "error",
    );
  }
}

initialize();
