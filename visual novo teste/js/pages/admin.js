import { setButtonLoading } from "../ui/interaction-feedback.js";
import { isSupabaseConfigured } from "../config.js";
import { supabaseInitializationError } from "../supabase-client.js";
import { getCurrentSession, signInWithPassword, signOut } from "../services/auth-service.js";
import { createGiftList, getGiftLists, updateGiftList } from "../services/lists-service.js";
import { createAdminDialog } from "../ui/admin-dialog.js";
import { createListCoverPicker } from "../ui/list-cover-picker.js";
import { removeToyImage, uploadToyImage } from "../services/storage-service.js";

const elements = {
  feedback: document.querySelector("#admin-feedback"),
  loginSection: document.querySelector("#login-section"),
  loginForm: document.querySelector("#login-form"),
  loginSubmit: document.querySelector("#login-submit"),
  dashboard: document.querySelector("#dashboard-section"),
  account: document.querySelector("#dashboard-account"),
  sellerEmail: document.querySelector("#seller-email"),
  signOutButton: document.querySelector("#sign-out-button"),
  newListForm: document.querySelector("#new-list-form"),
  newListSubmit: document.querySelector("#new-list-submit"),
  newListDialog: document.querySelector("#new-list-dialog"),
  newListFeedback: document.querySelector("#new-list-feedback"),
  openNewList: document.querySelector("#open-new-list"),
  childName: document.querySelector("#child-name"),
  eventDate: document.querySelector("#event-date"),
  searchForm: document.querySelector("#list-search-form"),
  filters: document.querySelector("#list-filters"),
  search: document.querySelector("#list-search"),
  period: document.querySelector("#list-period"),
  customDateField: document.querySelector("#custom-list-date"),
  periodDate: document.querySelector("#list-period-date"),
  resultsCount: document.querySelector("#list-results-count"),
  clearFilters: document.querySelector("#clear-list-filters"),
  listsList: document.querySelector("#lists-list"),
  emptyState: document.querySelector("#lists-empty-state"),
  editDialog: document.querySelector("#edit-list-dialog"),
  editForm: document.querySelector("#edit-list-form"),
  editName: document.querySelector("#edit-child-name"),
  editDate: document.querySelector("#edit-event-date"),
  editSubmit: document.querySelector("#edit-list-submit"),
  editFeedback: document.querySelector("#edit-list-feedback"),
};

let currentLists = [];
let editingList = null;
let isSavingList = false;
let isCreatingList = false;
let hasLoadedLists = false;
let listLoadVersion = 0;

const newCoverPicker = createListCoverPicker({
  root: document.querySelector("#new-list-cover"),
  onFeedback: setNewListFeedback,
  onProcessing: (processing) => { elements.newListSubmit.disabled = isCreatingList || processing; },
});
const editCoverPicker = createListCoverPicker({
  root: document.querySelector("#edit-list-cover"),
  onFeedback: setEditFeedback,
  onProcessing: (processing) => { elements.editSubmit.disabled = isSavingList || processing; },
});

function setNewListFeedback(message, variant = "neutral") {
  elements.newListFeedback.textContent = message;
  elements.newListFeedback.hidden = !message;
  elements.newListFeedback.dataset.variant = variant;
}

const newListDialog = createAdminDialog({
  dialog: elements.newListDialog,
  initialFocus: elements.childName,
  canClose: () => !isCreatingList,
  onCloseBlocked: () => setNewListFeedback("Aguarde a conclusão da criação para fechar."),
  onClose: () => {
    elements.newListForm.reset();
    newCoverPicker.reset();
    setNewListFeedback("");
  },
});

function setEditFeedback(message, variant = "neutral") {
  elements.editFeedback.textContent = message;
  elements.editFeedback.hidden = !message;
  elements.editFeedback.dataset.variant = variant;
}

const editDialog = createAdminDialog({
  dialog: elements.editDialog,
  initialFocus: elements.editName,
  canClose: () => !isSavingList,
  onCloseBlocked: () => setEditFeedback("Aguarde a conclusão do salvamento para fechar."),
  getReturnFocus: () => [...elements.listsList.querySelectorAll(".list-edit-button")]
    .find((button) => button.dataset.listId === editingList?.id) || elements.search,
  onClose: () => {
    editingList = null;
    elements.editForm.reset();
    editCoverPicker.reset();
    setEditFeedback("");
  },
});

function openEditList(list, trigger) {
  if (isSavingList) return;
  editingList = list;
  elements.editForm.reset();
  elements.editName.value = list.child_name;
  elements.editDate.value = list.event_date;
  editCoverPicker.reset(list.cover_image_url);
  setEditFeedback("");
  editDialog.open(trigger);
}

function createEditButton(list) {
  const button = document.createElement("button");
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  button.type = "button";
  button.className = "list-edit-button";
  button.dataset.listId = list.id;
  button.title = "Editar nome, data e capa";
  button.setAttribute("aria-label", `Editar nome, data e capa da lista de ${list.child_name}`);
  button.setAttribute("aria-haspopup", "dialog");
  button.setAttribute("aria-controls", "edit-list-dialog");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "1.7");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  svg.setAttribute("aria-hidden", "true");
  path.setAttribute("d", "m15 5 4 4M4 20l4-1L20 7a2.8 2.8 0 0 0-4-4L4 15v5Z");
  svg.append(path);
  button.append(svg);
  button.addEventListener("click", () => openEditList(list, button));
  return button;
}

let feedbackTimeoutId = null;
function setFeedback(message, variant = "neutral", duration = 2000) {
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
  return new Intl.DateTimeFormat("pt-BR", { dateStyle: "medium" }).format(
    new Date(`${date}T12:00:00`),
  );
}

function createListCalendar(date) {
  const eventDate = new Date(`${date}T12:00:00`);
  const calendar = document.createElement("div");
  const month = document.createElement("span");
  const day = document.createElement("span");
  calendar.className = "list-date-badge";
  calendar.setAttribute("aria-hidden", "true");
  month.className = "list-date-month";
  month.textContent = new Intl.DateTimeFormat("pt-BR", { month: "short" })
    .format(eventDate).replace(/\.$/, "").toLocaleUpperCase("pt-BR");
  day.className = "list-date-day";
  day.textContent = new Intl.DateTimeFormat("pt-BR", { day: "2-digit" }).format(eventDate);
  calendar.append(month, day);
  return calendar;
}

function getPublicListUrl(slug) {
  const url = new URL("./lista.html", window.location.href);
  url.searchParams.set("lista", slug);
  return url.href;
}

function createListVisual(list) {
  if (!list.cover_image_url) return createListCalendar(list.event_date);
  const cover = document.createElement("div");
  const image = document.createElement("img");
  cover.className = "list-cover";
  image.alt = `Capa da festa de ${list.child_name}`;
  image.width = 72;
  image.height = 120;
  image.loading = "lazy";
  image.decoding = "async";
  image.addEventListener("error", () => cover.replaceWith(createListCalendar(list.event_date)), { once: true });
  image.src = list.cover_image_url;
  cover.append(image);
  return cover;
}

function getAdminListUrl(id) {
  const url = new URL("./admin-list.html", window.location.href);
  url.searchParams.set("id", id);
  return url.href;
}

function normalizeSearch(value) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("pt-BR").trim().replace(/\s+/g, " ");
}

function toLocalDateKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function getVisibleLists(lists) {
  const query = normalizeSearch(elements.search.value);
  const dateQuery = query.match(/^(\d{1,2})[/.\-](\d{1,2})(?:[/.\-](\d{4}))?$/);
  const today = new Date();
  const todayKey = toLocalDateKey(today);
  const lastDay = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 6);
  const lastDayKey = toLocalDateKey(lastDay);

  return lists.filter((list) => {
    const [year, month, day] = list.event_date.split("-");
    const matchesSearch = !query || (dateQuery
      ? Number(day) === Number(dateQuery[1]) && Number(month) === Number(dateQuery[2]) &&
        (!dateQuery[3] || year === dateQuery[3])
      : normalizeSearch(`${list.child_name} ${formatDate(list.event_date)} ${day}/${month}/${year} ${list.event_date}`).includes(query));
    const matchesPeriod = elements.period.value === "all" ||
      (elements.period.value === "next-seven" && list.event_date >= todayKey && list.event_date <= lastDayKey) ||
      (elements.period.value === "this-month" && list.event_date.slice(0, 7) === todayKey.slice(0, 7)) ||
      (elements.period.value === "custom" && (!elements.periodDate.value || list.event_date === elements.periodDate.value));
    return matchesSearch && matchesPeriod;
  }).sort((first, second) => {
    const firstHasPassed = first.event_date < todayKey;
    const secondHasPassed = second.event_date < todayKey;
    if (firstHasPassed !== secondHasPassed) return firstHasPassed ? 1 : -1;
    return firstHasPassed
      ? second.event_date.localeCompare(first.event_date)
      : first.event_date.localeCompare(second.event_date);
  });
}

function renderGiftLists(lists) {
  currentLists = lists;
  const visibleLists = getVisibleLists(lists);
  const hasFilters = Boolean(elements.search.value.trim()) || elements.period.value !== "all";
  elements.listsList.replaceChildren();
  elements.emptyState.hidden = visibleLists.length > 0;
  elements.clearFilters.hidden = !hasFilters;
  elements.resultsCount.textContent = hasFilters
    ? `${visibleLists.length} de ${lists.length} listas`
    : `${lists.length} ${lists.length === 1 ? "lista" : "listas"}`;

  if (visibleLists.length === 0) {
    elements.emptyState.textContent = lists.length === 0
      ? "Nenhuma lista criada ainda. Comece em “Nova lista”."
      : "Nenhuma lista encontrada. Tente outro nome ou data, ou limpe os filtros.";
    return;
  }

  for (const list of visibleLists) {
    const item = document.createElement("li");
    const details = document.createElement("div");
    const name = document.createElement("strong");
    const date = document.createElement("time");
    const itemCount = document.createElement("p");
    const actions = document.createElement("div");
    const manageLink = document.createElement("a");
    const publicLink = document.createElement("a");

    details.className = "list-summary-details";
    name.textContent = list.child_name;
    date.className = "panel-description";
    date.dateTime = list.event_date;
    date.textContent = formatDate(list.event_date);
    itemCount.className = "list-item-count";
    const count = list.item_count;
    itemCount.textContent = !Number.isSafeInteger(count) || count < 0
      ? "Quantidade de brinquedos indisponível"
      : count === 0 ? "Lista sem brinquedos"
        : `Lista com ${count} ${count === 1 ? "brinquedo" : "brinquedos"}`;
    actions.className = "list-summary-actions";
    manageLink.href = getAdminListUrl(list.id);
    manageLink.textContent = "Gerenciar";
    publicLink.href = getPublicListUrl(list.public_slug);
    publicLink.textContent = "Visualizar";
    publicLink.target = "_blank";
    publicLink.rel = "noopener noreferrer";

    details.append(name, date, itemCount);
    actions.append(manageLink, publicLink);
    item.append(createListVisual(list), details, actions, createEditButton(list));
    elements.listsList.append(item);
  }
}

async function loadGiftLists() {
  const version = ++listLoadVersion;
  elements.listsList.setAttribute("aria-busy", "true");
  elements.emptyState.setAttribute("aria-busy", "true");
  elements.filters.disabled = true;
  elements.emptyState.hidden = false;
  elements.emptyState.textContent = "Carregando listas…";

  try {
    const lists = await getGiftLists();
    if (version !== listLoadVersion) return;
    hasLoadedLists = true;
    renderGiftLists(lists);
    elements.filters.disabled = false;
  } catch (error) {
    if (version !== listLoadVersion) return;
    elements.emptyState.textContent = "Não foi possível carregar as listas. Recarregue a página para tentar novamente.";
    setFeedback(error.message, "error");
  } finally {
    if (version === listLoadVersion) {
      elements.listsList.setAttribute("aria-busy", "false");
      elements.emptyState.setAttribute("aria-busy", "false");
    }
  }
}

async function showDashboard(session) {
  elements.loginSection.hidden = true;
  elements.dashboard.hidden = false;
  elements.sellerEmail.textContent = session.user.email;
  elements.account.hidden = false;
  setFeedback("Administração liberada.", "success");
  await loadGiftLists();
}

window.addEventListener("pageshow", (event) => {
  if (event.persisted && !elements.dashboard.hidden) loadGiftLists();
});

function showLogin(message = "Entre para administrar as listas.") {
  elements.dashboard.hidden = true;
  elements.loginSection.hidden = false;
  elements.account.hidden = true;
  elements.sellerEmail.textContent = "";
  setFeedback(message);
}

elements.loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const formData = new FormData(elements.loginForm);
  const email = formData.get("email");
  const password = formData.get("password");

  setButtonLoading(elements.loginSubmit, true, "Entrando…");
  setFeedback("Verificando acesso…");

  try {
    const session = await signInWithPassword(email, password);
    await showDashboard(session);
    elements.loginForm.reset();
  } catch (error) {
    setFeedback(
      `Não foi possível entrar: ${error.message || "erro de autenticação desconhecido"}.`,
      "error",
    );
  } finally {
    setButtonLoading(elements.loginSubmit, false);
  }
});

elements.openNewList.addEventListener("click", () => {
  if (isCreatingList) return;
  elements.newListForm.reset();
  newCoverPicker.reset();
  setNewListFeedback("");
  newListDialog.open(elements.openNewList);
});

elements.searchForm.addEventListener("submit", (event) => event.preventDefault());
elements.search.addEventListener("input", () => renderGiftLists(currentLists));
elements.period.addEventListener("change", () => {
  const choosingDate = elements.period.value === "custom";
  elements.customDateField.hidden = !choosingDate;
  if (!choosingDate) elements.periodDate.value = "";
  renderGiftLists(currentLists);
  if (choosingDate) {
    elements.periodDate.focus({ preventScroll: true });
    try {
      elements.periodDate.showPicker?.();
    } catch {
      // O campo continua disponível se o navegador exigir um toque direto para abrir o calendário.
    }
  }
});
elements.periodDate.addEventListener("change", () => renderGiftLists(currentLists));
elements.clearFilters.addEventListener("click", () => {
  elements.search.value = "";
  elements.period.value = "all";
  elements.periodDate.value = "";
  elements.customDateField.hidden = true;
  renderGiftLists(currentLists);
  elements.search.focus({ preventScroll: true });
});

function getValidatedListValues(form, nameInput, dateInput, onError) {
  if (!form.reportValidity()) return null;
  const childName = nameInput.value.trim();
  const eventDate = dateInput.value;
  if (childName.length < 2 || childName.length > 100) {
    onError("Informe um nome entre 2 e 100 caracteres.", "error");
    nameInput.focus();
    return null;
  }
  const parsedDate = new Date(`${eventDate}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(eventDate) ||
      Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== eventDate) {
    onError("Informe uma data válida para o evento.", "error");
    dateInput.focus();
    return null;
  }
  return { childName, eventDate };
}

async function saveListWithCover(values, picker, existingList = null) {
  const listId = existingList?.id || crypto.randomUUID();
  let uploadedImage = null;
  let savedList;
  let uploading = false;

  try {
    if (picker.getFile()) {
      uploading = true;
      uploadedImage = await uploadToyImage(listId, picker.getFile());
      uploading = false;
      values.coverImageUrl = uploadedImage.publicUrl;
      values.coverImagePath = uploadedImage.path;
    } else if (picker.hasChanged()) {
      values.coverImageUrl = null;
      values.coverImagePath = null;
    }
    savedList = existingList
      ? await updateGiftList(listId, values)
      : await createGiftList({ id: listId, ...values });
  } catch (error) {
    let message = uploading
      ? "Não foi possível enviar a capa. Verifique sua conexão e tente novamente."
      : "Não foi possível salvar a lista. Verifique sua conexão e o acesso da sua conta.";
    if (["42703", "PGRST204"].includes(error.code) && /cover_image/.test(error.message || "")) {
      message = "A configuração das capas ainda não foi aplicada no banco. Execute a atualização 003_add_list_cover.sql.";
    }
    if (uploadedImage) {
      try {
        await removeToyImage(uploadedImage.path);
      } catch {
        message += " A foto enviada também não pôde ser apagada do armazenamento; pode haver um arquivo órfão.";
      }
    }
    throw new Error(message);
  }

  let warning = "";
  if (existingList?.cover_image_path && picker.hasChanged()) {
    try {
      await removeToyImage(existingList.cover_image_path);
    } catch {
      warning = "A lista foi salva, mas a capa anterior não pôde ser apagada do armazenamento.";
    }
  }
  return { list: savedList, warning };
}

elements.newListForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (isCreatingList || newCoverPicker.isProcessing()) return;
  const values = getValidatedListValues(elements.newListForm, elements.childName, elements.eventDate, setNewListFeedback);
  if (!values) return;
  let shouldReloadLists = false;

  isCreatingList = true;
  newCoverPicker.setDisabled(true);
  elements.newListForm.setAttribute("aria-busy", "true");
  setButtonLoading(elements.newListSubmit, true, "Criando…");
  setNewListFeedback("Criando a lista…");

  try {
    const { list } = await saveListWithCover(values, newCoverPicker);
    if (hasLoadedLists) {
      listLoadVersion += 1;
      renderGiftLists([list, ...currentLists]);
      elements.filters.disabled = false;
    } else {
      shouldReloadLists = true;
    }
    newListDialog.close("saved");
    const isVisible = getVisibleLists([list]).length > 0;
    setFeedback(
      isVisible ? `Lista de ${list.child_name} criada com sucesso.`
        : `Lista de ${list.child_name} criada. Limpe os filtros para encontrá-la.`,
      "success", 5000,
    );
  } catch (error) {
    setNewListFeedback(
      error.message,
      "error",
    );
  } finally {
    isCreatingList = false;
    newCoverPicker.setDisabled(false);
    elements.newListForm.removeAttribute("aria-busy");
    setButtonLoading(elements.newListSubmit, false);
  }

  if (shouldReloadLists) await loadGiftLists();
});

elements.editForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!editingList || isSavingList || editCoverPicker.isProcessing()) return;
  const values = getValidatedListValues(elements.editForm, elements.editName, elements.editDate, setEditFeedback);
  if (!values) return;

  isSavingList = true;
  editCoverPicker.setDisabled(true);
  elements.editForm.setAttribute("aria-busy", "true");
  setButtonLoading(elements.editSubmit, true, "Salvando…");
  setEditFeedback("Salvando as alterações…");

  try {
    const { list: updatedList, warning } = await saveListWithCover(values, editCoverPicker, editingList);
    listLoadVersion += 1;
    renderGiftLists(currentLists.map((list) =>
      list.id === updatedList.id ? { ...list, ...updatedList } : list,
    ));
    elements.filters.disabled = false;
    editDialog.close("saved");
    setFeedback(warning || "Lista atualizada com sucesso.", warning ? "error" : "success", warning ? 8000 : 2000);
  } catch (error) {
    setEditFeedback(error.message, "error");
  } finally {
    isSavingList = false;
    editCoverPicker.setDisabled(false);
    elements.editForm.removeAttribute("aria-busy");
    setButtonLoading(elements.editSubmit, false);
  }
});

elements.signOutButton.addEventListener("click", async () => {
  setButtonLoading(elements.signOutButton, true, "Saindo…");

  try {
    await signOut();
    showLogin("Sessão encerrada.");
  } catch (error) {
    setFeedback("Não foi possível encerrar a sessão. Tente novamente.", "error");
  } finally {
    setButtonLoading(elements.signOutButton, false);
  }
});

async function initialize() {
  if (!isSupabaseConfigured()) {
    showLogin("Configure a URL e a chave pública do Supabase primeiro.");
    return;
  }

  if (supabaseInitializationError) {
    elements.loginSubmit.disabled = true;
    setFeedback(
      "Não foi possível iniciar a conexão. Verifique sua internet e recarregue a página.",
      "error",
      0,
    );
    return;
  }

  try {
    const session = await getCurrentSession();
    if (session) {
      await showDashboard(session);
    } else {
      showLogin();
    }
  } catch (error) {
    showLogin("Não foi possível verificar sua sessão. Recarregue a página.");
  }
}

initialize();
