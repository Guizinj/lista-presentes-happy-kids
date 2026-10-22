import { isSupabaseConfigured } from "../config.js";
import { supabaseInitializationError } from "../supabase-client.js";
import { getCurrentSession } from "../services/auth-service.js";
import { deleteGiftList } from "../services/lists-service.js";
import {
  createGiftItem,
  deleteGiftItem,
  getGiftItems,
  getGiftListById,
  updateGiftItemStatus,
} from "../services/items-service.js";
import { removeToyImage, uploadToyImage } from "../services/storage-service.js";
import { createItemBatchEditor } from "../ui/item-batch-editor.js";
import { createAdminDialog } from "../ui/admin-dialog.js";

const listId = new URLSearchParams(window.location.search).get("id");
let currentList = null;
let currentItems = [];
let selectedItemId = null;
let isChangingItem = false;
let hasLoadedItems = false;
let itemsLoadVersion = 0;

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
  detailsRemove: document.querySelector("#item-details-remove"),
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

function setButtonLoading(button, isLoading, loadingLabel) {
  if (!button.dataset.defaultLabel) {
    button.dataset.defaultLabel = button.textContent.trim();
  }

  button.disabled = isLoading;
  button.textContent = isLoading ? loadingLabel : button.dataset.defaultLabel;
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
  listItem.append(card);
  return listItem;
}

function renderItems(items) {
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
    return;
  }

  elements.detailsDialog.setAttribute("aria-busy", "true");
  button.disabled = true;
  button.setAttribute("aria-busy", "true");
  setDetailsFeedback("Removendo o brinquedo…");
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
    detailsDialog.close("removed");
    renderItems(currentItems);
    setFeedback(message, variant);
    removed = true;
  } catch (error) {
    setFeedback("Não foi possível remover o brinquedo. Tente novamente.", "error");
  } finally {
    isChangingItem = false;
    elements.detailsDialog.removeAttribute("aria-busy");
    button.disabled = false;
    button.removeAttribute("aria-busy");
  }
  if (removed) await loadItems();
}

elements.detailsToggleStatus.addEventListener("click", () => {
  const item = getSelectedItem();
  if (item) toggleItemStatus(item, elements.detailsToggleStatus);
});

elements.detailsRemove.addEventListener("click", () => {
  const item = getSelectedItem();
  if (item) removeItem(item, elements.detailsRemove);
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

    if (failedRemovals.length > 0) {
      const photoLabel = failedRemovals.length === 1 ? "foto" : "fotos";
      elements.management.hidden = true;
      elements.listDate.textContent = "A lista e seus brinquedos foram excluídos.";
      setFeedback(
        `A lista foi excluída, mas ${failedRemovals.length} ${photoLabel} não puderam ser apagadas do Storage. Pode haver arquivos órfãos; volte para as listas.`,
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

const batchEditor = createItemBatchEditor({
  galleryInput: elements.galleryInput,
  cameraInput: elements.cameraInput,
  container: elements.batchItems,
  template: elements.batchTemplate,
  summary: elements.batchSummary,
  emptyState: elements.batchEmpty,
  onFeedback: setItemDialogFeedback,
  onChange: ({ count, preparing }) => {
    if (isSavingItem) return;
    elements.submit.disabled = preparing || count === 0;
    elements.submit.textContent = count === 1 ? "Salvar brinquedo" : "Salvar brinquedos";
  },
});

const itemDialog = createAdminDialog({
  dialog: elements.itemDialog,
  initialFocus: elements.itemDialog.querySelector(".admin-dialog-close"),
  canClose: () => !isSavingItem,
  onCloseBlocked: () => setItemDialogFeedback("Aguarde a conclusão do envio para fechar."),
  onClose: () => {
    elements.form.reset();
    batchEditor.clear();
    setItemDialogFeedback("");
  },
});

elements.openItemDialog.addEventListener("click", () => {
  if (isSavingItem) return;
  closeListOptions();
  elements.form.reset();
  batchEditor.clear();
  setItemDialogFeedback("");
  itemDialog.open(elements.openItemDialog);
});

elements.form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (isSavingItem || batchEditor.isPreparing() || !currentList) return;
  if (!batchEditor.validate()) return;
  const items = batchEditor.getItems();
  if (items.length === 0) {
    setItemDialogFeedback("Escolha ou tire as fotos antes de salvar.", "error");
    return;
  }

  let savedCount = 0;
  let failedCount = 0;
  let hiddenBySearch = false;
  isSavingItem = true;
  batchEditor.setLocked(true);
  elements.form.setAttribute("aria-busy", "true");
  elements.submit.disabled = true;

  try {
    for (const [index, item] of items.entries()) {
      const progress = `${index + 1} de ${items.length}`;
      elements.submit.textContent = `Salvando ${progress}…`;
      setItemDialogFeedback(`Salvando brinquedo ${progress}. Aguarde a conclusão do envio.`);
      batchEditor.setItemMessage(item.id, "Enviando foto…");
      let uploadedImage = null;
      let savedItem;
      try {
        uploadedImage = await uploadToyImage(currentList.id, item.file);
        batchEditor.setItemMessage(item.id, "Salvando brinquedo…");
        savedItem = await createGiftItem({
          listId: currentList.id,
          title: item.title,
          price: item.price,
          imageUrl: uploadedImage.publicUrl,
          imagePath: uploadedImage.path,
        });
      } catch (error) {
        failedCount += 1;
        let message = "Não foi possível salvar este brinquedo. Tente novamente.";
        if (uploadedImage) {
          try {
            await removeToyImage(uploadedImage.path);
          } catch (cleanupError) {
            message += " A foto enviada não pôde ser apagada do Storage.";
          }
        }
        batchEditor.setItemMessage(item.id, message, "error");
        continue;
      }

      // Retira somente itens confirmados, para a próxima tentativa não reenviá-los.
      batchEditor.markSaved(item.id);
      currentItems = [savedItem, ...currentItems];
      itemsLoadVersion += 1;
      savedCount += 1;
      hiddenBySearch ||= !normalizeSearch(savedItem.title).includes(normalizeSearch(elements.search.value));
    }

    if (savedCount > 0) {
      renderItems(currentItems);
      await loadItems();
    }

    if (failedCount > 0) {
      const saved = savedCount === 1 ? "1 brinquedo salvo." : `${savedCount} brinquedos salvos.`;
      const remaining = failedCount === 1 ? "1 não foi salvo." : `${failedCount} não foram salvos.`;
      setItemDialogFeedback(`${saved} ${remaining} Confira os itens restantes e tente novamente.`, "error");
    } else {
      itemDialog.close("saved");
      const message = savedCount === 1 ? "Brinquedo salvo com sucesso." : `${savedCount} brinquedos salvos com sucesso.`;
      setFeedback(hiddenBySearch ? `${message} Limpe a busca para ver todos.` : message, "success");
    }
  } finally {
    isSavingItem = false;
    elements.form.removeAttribute("aria-busy");
    batchEditor.setLocked(false);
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
