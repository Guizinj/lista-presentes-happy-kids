import { animateContentChange } from "../ui/interaction-feedback.js";
import { STORE_WHATSAPP_NUMBER, isSupabaseConfigured } from "../config.js";
import { supabaseInitializationError } from "../supabase-client.js";
import { getPublicGiftItems, getPublicGiftList } from "../services/public-lists-service.js";
import { createPublicGallery } from "../ui/public-gallery.js";
import { createGiftItemCard, formatPrice } from "../ui/item-card.js";

const listSlug = new URLSearchParams(window.location.search).get("lista");
let currentList = null;
let currentItems = [];
let selectedStatus = "all";

const elements = {
  title: document.querySelector("#list-title"),
  eventDate: document.querySelector("#list-event-date"),
  statusPanel: document.querySelector("#list-status"),
  statusTitle: document.querySelector("#list-status-title"),
  feedback: document.querySelector("#public-list-feedback"),
  catalog: document.querySelector("#catalog-section"),
  count: document.querySelector("#catalog-count"),
  items: document.querySelector("#gift-items"),
  gallery: document.querySelector("#gift-gallery"),
  filters: document.querySelector("#catalog-filters"),
  search: document.querySelector("#gift-search"),
  price: document.querySelector("#gift-price"),
  order: document.querySelector("#gift-order"),
  statusButtons: document.querySelectorAll("[data-status-filter]"),
  clearFilters: document.querySelector("#clear-gift-filters"),
  filterEmpty: document.querySelector("#catalog-empty"),
};

function isValidSlug(value) {
  return /^[a-f0-9]{32}$/i.test(value || "");
}

function isWhatsAppConfigured() {
  return /^\d{8,15}$/.test(STORE_WHATSAPP_NUMBER);
}

function formatDate(date) {
  const parsedDate = new Date(`${date}T12:00:00`);

  if (Number.isNaN(parsedDate.getTime())) return "Data do evento a confirmar";

  return new Intl.DateTimeFormat("pt-BR", { dateStyle: "long" }).format(parsedDate);
}

function setStatus(title, message, variant = "neutral") {
  elements.statusTitle.textContent = title;
  elements.feedback.textContent = message;
  elements.feedback.dataset.variant = variant;
  elements.statusPanel.setAttribute("aria-busy", "false");
  elements.statusPanel.hidden = false;
}

function getPurchaseUrl(item) {
  if (!currentList || item.status !== "available" || !isWhatsAppConfigured()) return null;

  const messageParts = [
    `Olá!`,
    `Estou acessando a lista de presentes de ${currentList.childName} e gostaria de comprar o seguinte presente:`,
    ``,
    `*Presente:* ${item.title}`,
  ];

  const price = formatPrice(item.price);

  if (price) {
    messageParts.push(`*Valor:* ${price}`);
  }

  messageParts.push(
    ``,
    `Pode me ajudar a finalizar a compra, por favor?`
  );

  return `https://wa.me/${STORE_WHATSAPP_NUMBER}?text=${encodeURIComponent(
    messageParts.join("\n")
  )}`;
}

const gallery = createPublicGallery({
  dialog: elements.gallery,
  getPurchaseUrl,
});

function normalizeSearch(value) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR").trim();
}

function matchesPrice(item) {
  const price = item.price;
  if (elements.price.value === "all") return true;
  if (elements.price.value === "no-price") return price === null;
  if (!Number.isFinite(price)) return false;
  if (elements.price.value === "under-50") return price <= 50;
  if (elements.price.value === "50-100") return price > 50 && price <= 100;
  if (elements.price.value === "100-200") return price > 100 && price <= 200;
  return price > 200;
}

function orderItems(items) {
  const ordered = [...items];
  if (elements.order.value === "default") return ordered;
  return ordered.sort((first, second) => {
    // Itens sem preço ficam ao final nas duas ordenações.
    if (!Number.isFinite(first.price)) return Number.isFinite(second.price) ? 1 : 0;
    if (!Number.isFinite(second.price)) return -1;
    return elements.order.value === "lowest" ? first.price - second.price : second.price - first.price;
  });
}

function renderItems() {
  elements.items.replaceChildren();
  const query = normalizeSearch(elements.search.value);
  const galleryItems = orderItems(currentItems);
  const items = galleryItems.filter((item) =>
    (!query || normalizeSearch(item.title).includes(query)) && matchesPrice(item) &&
    (selectedStatus === "all" || item.status === selectedStatus),
  );
  const hasFilters = Boolean(query) || elements.price.value !== "all" ||
    elements.order.value !== "default" || selectedStatus !== "all";
  const availableCount = currentItems.filter((item) => item.status === "available").length;
  const itemLabel = items.length === 1 ? "presente" : "presentes";
  const availableLabel = availableCount === 1 ? "disponível" : "disponíveis";

  elements.count.textContent = hasFilters
    ? `${items.length} de ${currentItems.length} ${currentItems.length === 1 ? "presente" : "presentes"}`
    : `${items.length} ${itemLabel}, ${availableCount} ${availableLabel}`;
  elements.clearFilters.hidden = !hasFilters;
  elements.filterEmpty.hidden = items.length > 0;
  elements.statusButtons.forEach((button) => {
    button.setAttribute("aria-pressed", String(button.dataset.statusFilter === selectedStatus));
  });

  items.forEach((item) => {
    const purchaseUrl = getPurchaseUrl(item);
    const card = createGiftItemCard(
      item,
      // A galeria mantém todos os presentes, inclusive os ocultos pelos filtros.
      () => gallery.open(galleryItems, galleryItems.findIndex((entry) => entry.id === item.id)),
      purchaseUrl,
    );
    elements.items.append(card);
  });
}

elements.filters.addEventListener("submit", (event) => event.preventDefault());
elements.search.addEventListener("input", renderItems);
for (const control of [elements.price, elements.order]) {
  control.addEventListener("change", () => {
    renderItems();
    animateContentChange(elements.items);
  });
}
elements.statusButtons.forEach((button) => button.addEventListener("click", () => {
  if (selectedStatus === button.dataset.statusFilter) return;
  selectedStatus = button.dataset.statusFilter;
  renderItems();
  animateContentChange(elements.items);
}));
elements.clearFilters.addEventListener("click", () => {
  elements.filters.reset();
  selectedStatus = "all";
  renderItems();
  elements.search.focus({ preventScroll: true });
  animateContentChange(elements.items);
});

async function initialize() {
  if (!isSupabaseConfigured()) {
    setStatus(
      "Lista indisponível",
      "A conexão da lista ainda não foi configurada. Tente novamente mais tarde.",
      "error",
    );
    return;
  }

  if (supabaseInitializationError) {
    elements.title.textContent = "Lista indisponível";
    elements.eventDate.textContent = "Verifique sua conexão e recarregue a página.";
    setStatus(
      "Não foi possível carregar a lista",
      "Não foi possível iniciar a conexão. Verifique sua internet e recarregue a página.",
      "error",
    );
    return;
  }

  if (!isValidSlug(listSlug)) {
    setStatus(
      "Link inválido",
      "Confira o link recebido e tente abri-lo novamente.",
      "error",
    );
    return;
  }

  setStatus("Carregando a lista", "Buscando os presentes disponíveis.");
  elements.statusPanel.setAttribute("aria-busy", "true");

  try {
    currentList = await getPublicGiftList(listSlug);

    if (!currentList) {
      elements.title.textContent = "Lista indisponível";
      elements.eventDate.textContent = "Este link não corresponde a uma lista pública.";
      setStatus(
        "Lista não encontrada",
        "Ela pode ter sido removida ou o link pode estar incompleto.",
        "error",
      );
      return;
    }

    elements.title.textContent = currentList.childName;
    elements.eventDate.textContent = `Aniversário: ${formatDate(currentList.eventDate)}`;
    document.title = `Lista de ${currentList.childName} | Happy Kids`;

    currentItems = await getPublicGiftItems(listSlug);

    if (currentItems.length === 0) {
      setStatus(
        "Lista em preparação",
        "Ainda não há presentes cadastrados. Volte em breve para conferir as novidades.",
      );
      return;
    }

    renderItems();
    elements.statusPanel.hidden = true;
    elements.catalog.hidden = false;
  } catch (error) {
    console.error("Não foi possível carregar a lista pública.", error);
    elements.title.textContent = "Lista indisponível";
    elements.eventDate.textContent = "Tente novamente em alguns instantes.";
    setStatus(
      "Não foi possível carregar a lista",
      "Verifique sua conexão com a internet e tente novamente.",
      "error",
    );
  } finally {
    elements.statusPanel.setAttribute("aria-busy", "false");
  }
}

initialize();
