const API_ROOT = ["localhost", "127.0.0.1"].includes(window.location.hostname)
  ? `${window.location.origin}/api`
  : "https://inventory-backend-7bni.onrender.com/api";
const API_BASE_URL = `${API_ROOT}/inventory`;
const PAGE_SIZE = 10;
const EXPIRING_WINDOW_DAYS = 30;
const state = {
  items: [],
  currentPage: 0,
  totalPages: 1,
  totalItems: 0,
  inventorySize: 0,
  allItems: [],
  loadSequence: 0,
  searchTimer: null,
  toastTimer: null,
  notificationTimer: null,
  userNotifications: [],
  view: "dashboard",
  movementType: "IN",
  csrfToken: "",
  user: null,
  operationsTab: "suppliers",
  operationData: {
    suppliers: [],
    orders: [],
    locations: [],
    sales: [],
    notifications: [],
    audit: []
  }
};

const elements = {
  rows: document.getElementById("inventoryRows"),
  historyRows: document.getElementById("historyRows"),
  historyCount: document.getElementById("historyCount"),
  messages: document.getElementById("contactMessages"),
  messagesCount: document.getElementById("messagesCount"),
  userNotificationList: document.getElementById("userNotificationList"),
  userNotificationCount: document.getElementById("userNotificationCount"),
  categoryChart: document.getElementById("categoryChart"),
  count: document.getElementById("inventoryCount"),
  search: document.getElementById("searchInput"),
  sort: document.getElementById("sortSelect"),
  category: document.getElementById("categorySelect"),
  lowStock: document.getElementById("lowStockToggle"),
  pageSummary: document.getElementById("pageSummary"),
  itemDialog: document.getElementById("itemDialog"),
  itemForm: document.getElementById("itemForm"),
  movementDialog: document.getElementById("movementDialog"),
  movementForm: document.getElementById("movementForm"),
  receiveDialog: document.getElementById("receiveDialog"),
  receiveForm: document.getElementById("receiveForm"),
  toast: document.getElementById("toast")
};

function itemName(item) {
  return item.name || item.productName || "Unnamed item";
}

function formatCurrency(value) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2
  }).format(Number(value) || 0);
}

function formatDate(value) {
  if (!value) return "—";
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" }).format(date);
}

function formatDateTime(value) {
  if (!value) return "—";
  const normalized = value.includes("T") ? value : value.replace(" ", "T");
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit"
  }).format(date);
}

function daysUntilExpiration(item) {
  if (!item.expirationDate) return null;
  const date = new Date(`${item.expirationDate}T00:00:00`);
  if (Number.isNaN(date.getTime())) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.ceil((date.getTime() - today.getTime()) / 86400000);
}

function showToast(message, isError = false) {
  window.clearTimeout(state.toastTimer);
  elements.toast.textContent = message;
  elements.toast.classList.toggle("error", isError);
  elements.toast.classList.add("show");
  state.toastTimer = window.setTimeout(() => elements.toast.classList.remove("show"), 3600);
}

async function requestJson(url, options) {
  const headers = new Headers(options?.headers || {});
  const method = (options?.method || "GET").toUpperCase();
  if (method !== "GET" && method !== "HEAD" && state.csrfToken) {
    headers.set("X-XSRF-TOKEN", state.csrfToken);
  }
  const response = await fetch(url, {
    ...options,
    headers,
    credentials: "include"
  });
  let data;
  try {
    data = await response.json();
  } catch {
    throw new Error(`The server returned an invalid response (${response.status}).`);
  }
  if (!response.ok || data.success === false) {
    const error = new Error(data.message || `Request failed (${response.status}).`);
    error.status = response.status;
    throw error;
  }
  return data;
}

function updateStats(stats) {
  document.getElementById("statItems").textContent = Number(stats.totalItems || 0).toLocaleString("en-IN");
  document.getElementById("statQuantity").textContent = Number(stats.totalQuantity || 0).toLocaleString("en-IN");
  document.getElementById("statCategories").textContent = Number(stats.categoriesCount || 0).toLocaleString("en-IN");
  document.getElementById("statValue").textContent = formatCurrency(stats.totalStockValue);
  document.getElementById("statLowStock").textContent = Number(stats.lowStockCount || 0).toLocaleString("en-IN");
  document.getElementById("statExpiring").textContent = Number(stats.expiringCount || 0).toLocaleString("en-IN");
  renderCategoryChart(stats.categoryStock || {});
}

function renderUserNotifications(notifications) {
  const container = elements.userNotificationList;
  container.replaceChildren();
  const unreadCount = notifications.filter(notification => !notification.read).length;
  elements.userNotificationCount.textContent = `${unreadCount} unread · ${notifications.length} total`;
  if (!notifications.length) {
    const empty = document.createElement("p");
    empty.className = "message-empty";
    empty.textContent = "No low-stock alerts for your inventory.";
    container.append(empty);
    return;
  }

  notifications.forEach(notification => {
    const article = document.createElement("article");
    article.className = `user-notification${notification.read ? " read" : ""}`;
    const copy = document.createElement("div");
    copy.className = "user-notification-copy";
    const message = document.createElement("p");
    message.className = "user-notification-message";
    message.textContent = notification.message || "Low-stock alert";
    const createdAt = document.createElement("time");
    createdAt.textContent = formatDateTime(notification.createdAt);
    copy.append(message, createdAt);
    article.append(copy);
    if (!notification.read) {
      article.append(makeAction(
        "Mark read",
        () => markUserNotificationRead(notification.id),
        `Mark notification ${notification.id} as read`,
        "button button-outline"
      ));
    }
    container.append(article);
  });
}

async function loadUserNotifications() {
  elements.userNotificationCount.textContent = "Loading alerts...";
  try {
    const notifications = await requestJson(`${API_ROOT}/notifications`);
    if (!Array.isArray(notifications)) throw new Error("The server returned invalid notifications.");
    state.userNotifications = notifications;
    renderUserNotifications(notifications);
  } catch (error) {
    elements.userNotificationCount.textContent = "Alerts unavailable";
    const message = document.createElement("p");
    message.className = "message-empty";
    message.textContent = `Unable to load alerts: ${error.message}`;
    elements.userNotificationList.replaceChildren(message);
  }
}

async function markUserNotificationRead(id) {
  try {
    await requestJson(`${API_ROOT}/notifications/${encodeURIComponent(id)}/read`, { method: "POST" });
    await loadUserNotifications();
  } catch (error) {
    showToast(`Unable to update alert: ${error.message}`, true);
  }
}

function renderCategoryChart(categoryStock) {
  const entries = Object.entries(categoryStock).sort((a, b) => b[1] - a[1]);
  elements.categoryChart.replaceChildren();
  if (!entries.length) {
    const message = document.createElement("p");
    message.className = "chart-message";
    message.textContent = "No category stock to display.";
    elements.categoryChart.append(message);
    return;
  }
  const maximum = Math.max(...entries.map(([, quantity]) => Number(quantity) || 0), 1);
  entries.forEach(([category, quantity]) => {
    const row = document.createElement("div");
    row.className = "chart-row";
    const label = document.createElement("span");
    label.className = "chart-category";
    label.textContent = category;
    const track = document.createElement("div");
    track.className = "chart-track";
    track.setAttribute("role", "img");
    track.setAttribute("aria-label", `${category}: ${quantity} units`);
    const bar = document.createElement("div");
    bar.className = "chart-bar";
    bar.style.width = `${Math.max(quantity > 0 ? 2 : 0, Number(quantity) / maximum * 100)}%`;
    track.append(bar);
    const value = document.createElement("strong");
    value.className = "chart-value";
    value.textContent = Number(quantity).toLocaleString("en-IN");
    row.append(label, track, value);
    elements.categoryChart.append(row);
  });
}

function updateCategoryOptions(categories) {
  const selected = elements.category.value;
  const options = [new Option("All categories", "")];
  [...categories].sort((a, b) => a.localeCompare(b)).forEach(category => {
    options.push(new Option(category, category));
  });
  elements.category.replaceChildren(...options);
  if (categories.includes(selected)) elements.category.value = selected;
}

function makeBadge(label, className) {
  const badge = document.createElement("span");
  badge.className = `badge ${className}`;
  badge.textContent = label;
  return badge;
}

function makeCell(row, text, className = "") {
  const cell = document.createElement("td");
  cell.textContent = text;
  if (className) cell.className = className;
  row.append(cell);
  return cell;
}

function makeAction(label, action, accessibleLabel, className = "") {
  const button = document.createElement("button");
  button.type = "button";
  button.className = `row-action${className ? ` ${className}` : ""}`;
  button.textContent = label;
  button.setAttribute("aria-label", accessibleLabel);
  button.addEventListener("click", action);
  return button;
}

function renderEmptyState() {
  const row = document.createElement("tr");
  const cell = document.createElement("td");
  cell.colSpan = 8;
  cell.className = "table-message";
  const box = document.createElement("div");
  box.className = "empty-state-box";
  const mark = document.createElement("div");
  mark.className = "empty-mark";
  mark.textContent = "—";
  const title = document.createElement("h3");
  title.textContent = state.inventorySize === 0 ? "No inventory yet" : "No matching items";
  const description = document.createElement("p");
  description.textContent = state.inventorySize === 0
    ? "Add your first product to start tracking stock and inventory value."
    : "Try changing your search or filters to find an item.";
  box.append(mark, title, description);
  if (state.inventorySize === 0) {
    const addButton = document.createElement("button");
    addButton.type = "button";
    addButton.className = "button button-primary";
    addButton.textContent = "Add first item";
    addButton.addEventListener("click", () => openItemDialog());
    box.append(addButton);
  }
  cell.append(box);
  row.append(cell);
  elements.rows.append(row);
}

function renderInventory() {
  elements.rows.replaceChildren();
  elements.rows.closest("table").setAttribute("aria-busy", "false");
  elements.count.textContent = `${state.totalItems.toLocaleString("en-IN")} ${state.totalItems === 1 ? "item" : "items"} found`;
  elements.pageSummary.textContent = `Page ${state.currentPage + 1} of ${state.totalPages}`;
  document.getElementById("previousPage").disabled = state.currentPage <= 0;
  document.getElementById("nextPage").disabled = state.currentPage >= state.totalPages - 1;
  if (!state.items.length) {
    renderEmptyState();
    return;
  }

  const maximum = Math.max(...state.items.map(item => Number(item.quantity) || 0), 1);
  state.items.forEach(item => {
    const row = document.createElement("tr");
    makeCell(row, item.productId || "—", "product-id-cell");
    const productCell = document.createElement("td");
    const product = document.createElement("div");
    product.className = "product-cell";
    const avatar = document.createElement("span");
    avatar.className = "product-avatar";
    avatar.textContent = itemName(item).slice(0, 2);
    const details = document.createElement("div");
    const name = document.createElement("div");
    name.className = "product-name";
    name.textContent = itemName(item);
    details.append(name);
    product.append(avatar, details);
    productCell.append(product);
    row.append(productCell);

    const quantity = Number(item.quantity) || 0;
    const reorderLevel = Number(item.reorderLevel ?? 10);
    const quantityCell = makeCell(row, "", "quantity-cell");
    const quantityText = document.createElement("div");
    quantityText.className = "quantity-text";
    const amount = document.createElement("strong");
    amount.textContent = quantity.toLocaleString("en-IN");
    quantityText.append(amount);
    const track = document.createElement("div");
    track.className = "quantity-track";
    track.setAttribute("role", "img");
    track.setAttribute("aria-label", `${quantity} units in stock`);
    const fill = document.createElement("div");
    fill.className = `quantity-fill${quantity <= reorderLevel ? " low" : ""}`;
    fill.style.width = `${Math.max(quantity > 0 ? 2 : 0, Math.min(100, quantity / maximum * 100))}%`;
    track.append(fill);
    quantityCell.append(quantityText, track);

    makeCell(row, item.category || "Uncategorized");
    makeCell(row, formatCurrency(item.unitPrice));
    makeCell(row, formatDate(item.expirationDate));

    const statusCell = document.createElement("td");
    const days = daysUntilExpiration(item);
    if (days !== null && days <= EXPIRING_WINDOW_DAYS) statusCell.append(makeBadge("Expiring soon", "expiring"));
    else if (quantity <= reorderLevel) statusCell.append(makeBadge("Low stock", "low"));
    else statusCell.append(makeBadge("In stock", "stock"));
    row.append(statusCell);

    const actionsCell = document.createElement("td");
    const actions = document.createElement("div");
    actions.className = "row-actions";
    actions.append(
      makeAction("Edit", () => openItemDialog(item), `Edit ${itemName(item)}`)
    );
    if (state.user?.role === "ADMIN") {
      actions.append(makeAction("Delete", () => deleteItem(item), `Delete ${itemName(item)}`, "delete"));
    }
    actionsCell.append(actions);
    row.append(actionsCell);
    elements.rows.append(row);
  });
}

function inventoryUrl(page = state.currentPage) {
  const sortValues = {
    name: ["name", "asc"],
    idAsc: ["productId", "asc"],
    quantityAsc: ["quantity", "asc"],
    quantityDesc: ["quantity", "desc"],
    expiration: ["expirationDate", "asc"],
    priceDesc: ["unitPrice", "desc"],
    category: ["category", "asc"]
  };
  const [sort, direction] = sortValues[elements.sort.value] || sortValues.name;
  const params = new URLSearchParams({
    page: String(page),
    size: String(PAGE_SIZE),
    sort,
    direction,
    search: elements.search.value.trim(),
    category: elements.category.value,
    lowStockOnly: String(elements.lowStock.checked)
  });
  return `${API_BASE_URL}/all?${params}`;
}

async function loadInventory() {
  const sequence = ++state.loadSequence;
  elements.count.textContent = "Loading inventory...";
  elements.rows.closest("table").setAttribute("aria-busy", "true");
  const loadingRow = document.createElement("tr");
  const loadingCell = document.createElement("td");
  loadingCell.colSpan = 8;
  loadingCell.className = "table-message loading-message";
  loadingCell.textContent = "Loading inventory...";
  loadingRow.append(loadingCell);
  elements.rows.replaceChildren(loadingRow);
  try {
    const [statsData, pageData] = await Promise.all([
      requestJson(`${API_BASE_URL}/statistics`),
      requestJson(inventoryUrl())
    ]);
    if (sequence !== state.loadSequence) return;
    if (!statsData.statistics || !Array.isArray(pageData.items)) {
      throw new Error("The server returned an incomplete inventory response.");
    }
    updateStats(statsData.statistics);
    state.inventorySize = Number(statsData.statistics.totalItems || 0);
    const oldCategory = elements.category.value;
    updateCategoryOptions(statsData.statistics.categories || []);
    if (oldCategory && elements.category.value !== oldCategory) {
      state.currentPage = 0;
      return loadInventory();
    }
    state.totalItems = Number(pageData.totalItems || 0);
    if (state.totalItems === 0 && state.currentPage !== 0) {
      state.currentPage = 0;
      return loadInventory();
    }
    if (pageData.totalPages > 0 && state.currentPage >= pageData.totalPages) {
      state.currentPage = pageData.totalPages - 1;
      return loadInventory();
    }
    state.items = pageData.items;
    state.currentPage = Number(pageData.page || 0);
    state.totalPages = Math.max(Number(pageData.totalPages || 0), 1);
    renderInventory();
  } catch (error) {
    if (sequence !== state.loadSequence) return;
    state.items = [];
    elements.rows.replaceChildren();
    const row = document.createElement("tr");
    const cell = document.createElement("td");
    cell.colSpan = 8;
    cell.className = "table-message";
    cell.textContent = `Unable to load inventory: ${error.message}`;
    row.append(cell);
    elements.rows.append(row);
    elements.count.textContent = "Inventory unavailable";
    elements.rows.closest("table").setAttribute("aria-busy", "false");
    showToast(`Unable to load inventory: ${error.message}`, true);
  }
}

function clearFormErrors(form) {
  form.querySelectorAll(".field").forEach(field => field.classList.remove("has-error"));
  form.querySelectorAll(".field-error").forEach(error => { error.textContent = ""; });
  const formError = document.getElementById(form.id === "itemForm" ? "formError" : "movementFormError");
  formError.hidden = true;
  formError.textContent = "";
}

function showFieldError(form, fieldName, message, prefix = "error-") {
  const error = document.getElementById(`${prefix}${fieldName}`);
  if (!error) return false;
  error.textContent = message;
  const field = error.closest(".field");
  if (field) field.classList.add("has-error");
  return true;
}

function displayFormError(form, message, prefix = "error-") {
  const normalized = message.toLowerCase();
  const candidates = [
    ["productId", /product.?id|identifier/],
    ["name", /product.?name|name cannot|name is required/],
    ["quantity", /quantity|stock/],
    ["category", /categor/],
    ["unitPrice", /price/],
    ["expirationDate", /expir/],
    ["reorderLevel", /reorder/]
  ];
  const match = candidates.find(([, pattern]) => pattern.test(normalized));
  if (match && showFieldError(form, match[0], message, prefix)) return;
  const formError = document.getElementById(form.id === "itemForm" ? "formError" : "movementFormError");
  formError.textContent = message;
  formError.hidden = false;
}

function validateItemForm(form, mode) {
  clearFormErrors(form);
  let valid = true;
  const fields = [
    ["productId", document.getElementById("productId"), "Product ID is required."],
    ["unitPrice", document.getElementById("unitPrice"), "Enter a valid non-negative unit price."],
    ["reorderLevel", document.getElementById("reorderLevel"), "Enter a non-negative reorder level."]
  ];
  if (mode === "add") fields.push(["quantity", document.getElementById("quantity"), "Enter a non-negative opening quantity."]);
  fields.forEach(([name, input, message]) => {
    const value = input.value.trim();
    const number = Number(value);
    const numericInvalid = input.type === "number" && (
      !Number.isFinite(number)
      || number < Number(input.min)
      || (input.step === "1" && !Number.isInteger(number))
    );
    if ((input.required && !value) || numericInvalid) {
      showFieldError(form, name, message);
      valid = false;
    }
  });
  const expiration = document.getElementById("expirationDate");
  if (expiration.value) {
    const today = new Date();
    today.setMinutes(today.getMinutes() - today.getTimezoneOffset());
    if (expiration.value < today.toISOString().slice(0, 10)) {
      showFieldError(form, "expirationDate", "Expiration date cannot be in the past.");
      valid = false;
    }
  }
  return valid;
}

function openItemDialog(item = null) {
  const form = elements.itemForm;
  clearFormErrors(form);
  form.reset();
  const editing = Boolean(item);
  document.getElementById("formMode").value = editing ? "edit" : "add";
  document.getElementById("itemDialogTitle").textContent = editing ? "Edit item" : "Add item";
  document.getElementById("itemDialogSubtitle").textContent = editing
    ? "Update product details. Stock quantity is managed separately."
    : "Enter the product details and opening quantity.";
  document.getElementById("saveItemButton").textContent = editing ? "Save changes" : "Add item";
  const productId = document.getElementById("productId");
  productId.disabled = editing;
  const quantityInput = document.getElementById("quantity");
  quantityInput.disabled = editing;
  const quantityLabel = document.querySelector("label[for='quantity']");
  quantityLabel.firstChild.textContent = editing ? "Current quantity " : "Opening quantity ";
  quantityLabel.querySelector("span").hidden = editing;
  if (item) {
    productId.value = item.productId;
    document.getElementById("productName").value = itemName(item);
    document.getElementById("sku").value = item.sku || "";
    document.getElementById("barcode").value = item.barcode || "";
    document.getElementById("productCategory").value = item.category || "";
    document.getElementById("unitPrice").value = Number(item.unitPrice) || 0;
    document.getElementById("expirationDate").value = item.expirationDate || "";
    document.getElementById("reorderLevel").value = Number(item.reorderLevel ?? 10);
    quantityInput.value = Number(item.quantity) || 0;
  }
  elements.itemDialog.showModal();
  (editing ? document.getElementById("productName") : productId).focus();
}

async function saveItem(event) {
  event.preventDefault();
  const form = elements.itemForm;
  const mode = document.getElementById("formMode").value;
  if (!validateItemForm(form, mode)) return;
  const item = {
    productId: document.getElementById("productId").value.trim(),
    name: document.getElementById("productName").value.trim(),
    sku: document.getElementById("sku").value.trim() || null,
    barcode: document.getElementById("barcode").value.trim() || null,
    quantity: Number(document.getElementById("quantity").value),
    expirationDate: document.getElementById("expirationDate").value || null,
    category: document.getElementById("productCategory").value.trim(),
    unitPrice: Number(document.getElementById("unitPrice").value),
    reorderLevel: Number(document.getElementById("reorderLevel").value)
  };
  const button = document.getElementById("saveItemButton");
  button.disabled = true;
  try {
    const url = mode === "add"
      ? `${API_BASE_URL}/add`
      : `${API_BASE_URL}/${encodeURIComponent(item.productId)}`;
    await requestJson(url, {
      method: mode === "add" ? "POST" : "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(item)
    });
    elements.itemDialog.close();
    state.currentPage = 0;
    await Promise.all([loadInventory(), loadUserNotifications()]);
    showToast(mode === "add" ? "Item added to inventory." : "Item details updated.");
  } catch (error) {
    displayFormError(form, error.message);
  } finally {
    button.disabled = false;
  }
}

async function deleteItem(item) {
  if (!window.confirm(`Delete ${itemName(item)} (${item.productId})? This cannot be undone.`)) return;
  try {
    await requestJson(`${API_BASE_URL}/${encodeURIComponent(item.productId)}`, { method: "DELETE" });
    await loadInventory();
    showToast("Item deleted. Its stock history is retained.");
  } catch (error) {
    showToast(`Unable to delete item: ${error.message}`, true);
  }
}

function populateMovementProducts() {
  const select = document.getElementById("movementProduct");
  const previous = select.value;
  const options = [new Option("Select a product", "")];
  [...state.allItems]
    .sort((a, b) => itemName(a).localeCompare(itemName(b)))
    .forEach(item => options.push(new Option(`${itemName(item)} (${item.productId})`, item.productId)));
  select.replaceChildren(...options);
  if (state.allItems.some(item => item.productId === previous)) select.value = previous;
}

async function loadAllItems() {
  const data = await requestJson(`${API_BASE_URL}/all`);
  if (!Array.isArray(data.items)) throw new Error("The server did not return the product list.");
  state.allItems = data.items;
  populateMovementProducts();
}

async function openMovementDialog(type) {
  const form = elements.movementForm;
  clearFormErrors(form);
  form.reset();
  try {
    await loadAllItems();
    if (!state.allItems.length) {
      showToast("Add an inventory item before recording a stock movement.", true);
      return;
    }
    state.movementType = type;
    document.getElementById("movementType").value = type;
    document.getElementById("movementDialogTitle").textContent = type === "IN" ? "Stock in" : "Stock out";
    document.getElementById("movementDialogSubtitle").textContent = type === "IN"
      ? "Record incoming units for a product."
      : "Record units issued from available stock.";
    document.getElementById("movementActor").textContent = state.user.username;
    elements.movementDialog.showModal();
    document.getElementById("movementProduct").focus();
  } catch (error) {
    showToast(`Unable to load products: ${error.message}`, true);
  }
}

async function saveMovement(event) {
  event.preventDefault();
  const form = elements.movementForm;
  clearFormErrors(form);
  const productId = document.getElementById("movementProduct").value;
  const quantityInput = document.getElementById("movementQuantity");
  const quantity = Number(quantityInput.value);
  let valid = true;
  if (!productId) {
    showFieldError(form, "productId", "Select a product.", "movement-error-");
    valid = false;
  }
  if (!Number.isInteger(quantity) || quantity < 1) {
    showFieldError(form, "quantity", "Quantity must be a whole number greater than zero.", "movement-error-");
    valid = false;
  }
  if (!valid) return;
  const button = document.getElementById("submitMovementButton");
  button.disabled = true;
  try {
    await requestJson(`${API_BASE_URL}/stock-${state.movementType.toLowerCase()}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ productId, quantity })
    });
    elements.movementDialog.close();
    await Promise.all([loadInventory(), loadAllItems(), loadUserNotifications()]);
    showToast(state.movementType === "IN" ? "Stock received." : "Stock issued.");
    if (state.view === "history") await loadHistory();
  } catch (error) {
    displayFormError(form, error.message, "movement-error-");
  } finally {
    button.disabled = false;
  }
}

async function loadHistory() {
  elements.historyCount.textContent = "Loading movement history...";
  elements.historyRows.replaceChildren();
  try {
    const data = await requestJson(`${API_BASE_URL}/movements`);
    if (!Array.isArray(data.movements)) throw new Error("The server did not return movement records.");
    elements.historyCount.textContent = `${data.movements.length.toLocaleString("en-IN")} recorded movements`;
    if (!data.movements.length) {
      const row = document.createElement("tr");
      const cell = document.createElement("td");
      cell.colSpan = 5;
      cell.className = "table-message";
      cell.textContent = "No stock movements have been recorded yet.";
      row.append(cell);
      elements.historyRows.append(row);
      return;
    }
    data.movements.forEach(movement => {
      const row = document.createElement("tr");
      makeCell(row, movement.productId || "—");
      const typeCell = makeCell(row, movement.type === "IN" ? "Stock in" : "Stock out");
      typeCell.className = movement.type === "IN" ? "movement-in" : "movement-out";
      makeCell(row, Number(movement.quantity || 0).toLocaleString("en-IN"));
      makeCell(row, movement.user || movement.performedBy || "system");
      makeCell(row, formatDateTime(movement.movementDate));
      elements.historyRows.append(row);
    });
  } catch (error) {
    elements.historyCount.textContent = "Movement history unavailable";
    const row = document.createElement("tr");
    const cell = document.createElement("td");
    cell.colSpan = 5;
    cell.className = "table-message";
    cell.textContent = `Unable to load movement history: ${error.message}`;
    row.append(cell);
    elements.historyRows.append(row);
  }
}

const OPERATION_ROLES = {
  suppliers: ["ADMIN", "MANAGER", "STOREKEEPER"],
  sales: ["ADMIN", "MANAGER", "ACCOUNTANT"],
  storage: ["ADMIN", "MANAGER", "STOREKEEPER"],
  alerts: ["ADMIN", "MANAGER"]
};

function canUseOperationsTab(tab) {
  return OPERATION_ROLES[tab]?.includes(state.user?.role) === true;
}

function renderOperationMessage(tbody, columnCount, message) {
  const row = document.createElement("tr");
  const cell = document.createElement("td");
  cell.colSpan = columnCount;
  cell.className = "table-message";
  cell.textContent = message;
  row.append(cell);
  tbody.replaceChildren(row);
}

function setSelectOptions(select, placeholder, options, valueFor, labelFor) {
  const selected = select.value;
  const children = [new Option(placeholder, "")];
  options.forEach(option => children.push(new Option(labelFor(option), String(valueFor(option)))));
  select.replaceChildren(...children);
  if (options.some(option => String(valueFor(option)) === selected)) select.value = selected;
}

function renderSuppliers() {
  const tbody = document.getElementById("supplierRows");
  tbody.replaceChildren();
  if (!state.operationData.suppliers.length) {
    renderOperationMessage(tbody, 4, "No suppliers yet. Add a supplier to create purchase orders.");
    return;
  }
  state.operationData.suppliers.forEach(supplier => {
    const row = document.createElement("tr");
    makeCell(row, supplier.name || "—");
    makeCell(row, supplier.email || "—");
    makeCell(row, supplier.phone || "—");
    makeCell(row, supplier.address || "—");
    tbody.append(row);
  });
}

function renderPurchaseOrders() {
  const tbody = document.getElementById("purchaseOrderRows");
  tbody.replaceChildren();
  if (!state.operationData.orders.length) {
    renderOperationMessage(tbody, 8, "No purchase orders have been created.");
    return;
  }
  state.operationData.orders.forEach(order => {
    const row = document.createElement("tr");
    const supplier = state.operationData.suppliers.find(value => value.id === order.supplierId);
    makeCell(row, `#${order.id}`);
    makeCell(row, supplier?.name || `Supplier ${order.supplierId}`);
    makeCell(row, order.productId || "—");
    makeCell(row, Number(order.quantity || 0).toLocaleString("en-IN"));
    makeCell(row, Number(order.receivedQuantity || 0).toLocaleString("en-IN"));
    makeCell(row, order.status || "—");
    makeCell(row, formatDateTime(order.createdAt));
    const actionCell = document.createElement("td");
    if (order.status !== "RECEIVED" && order.status !== "CANCELLED") {
      actionCell.append(makeAction("Receive", () => openReceiveDialog(order), `Receive stock for order ${order.id}`));
    } else {
      actionCell.textContent = "—";
    }
    row.append(actionCell);
    tbody.append(row);
  });
}

function renderSales() {
  const tbody = document.getElementById("saleRows");
  tbody.replaceChildren();
  if (!state.operationData.sales.length) {
    renderOperationMessage(tbody, 6, "No sales have been recorded.");
    return;
  }
  state.operationData.sales.forEach(sale => {
    const row = document.createElement("tr");
    makeCell(row, sale.customerName || "—");
    makeCell(row, sale.productId || "—");
    makeCell(row, Number(sale.quantity || 0).toLocaleString("en-IN"));
    makeCell(row, formatCurrency(sale.unitPrice));
    makeCell(row, formatCurrency(sale.totalAmount));
    makeCell(row, formatDateTime(sale.createdAt));
    tbody.append(row);
  });
}

function renderLocations() {
  const tbody = document.getElementById("locationRows");
  tbody.replaceChildren();
  if (!state.operationData.locations.length) {
    renderOperationMessage(tbody, 4, "No inventory locations have been created.");
    return;
  }
  state.operationData.locations.forEach(location => {
    const row = document.createElement("tr");
    makeCell(row, location.code || "—");
    makeCell(row, location.warehouse || "—");
    makeCell(row, location.rack || "—");
    makeCell(row, location.bin || "—");
    tbody.append(row);
  });
}

function renderBatches(batches) {
  const tbody = document.getElementById("batchRows");
  tbody.replaceChildren();
  if (!batches.length) {
    renderOperationMessage(tbody, 4, "No batches are recorded for this product.");
    return;
  }
  batches.forEach(batch => {
    const row = document.createElement("tr");
    makeCell(row, batch.batchNumber || "—");
    makeCell(row, batch.productId || "—");
    makeCell(row, Number(batch.quantity || 0).toLocaleString("en-IN"));
    makeCell(row, formatDate(batch.expiryDate));
    tbody.append(row);
  });
}

function renderNotifications() {
  const tbody = document.getElementById("notificationRows");
  tbody.replaceChildren();
  if (!state.operationData.notifications.length) {
    renderOperationMessage(tbody, 5, "No alerts yet. Generate alerts to check current stock.");
    return;
  }
  state.operationData.notifications.forEach(notification => {
    const row = document.createElement("tr");
    makeCell(row, notification.type || "SYSTEM");
    makeCell(row, notification.message || "—");
    makeCell(row, formatDateTime(notification.createdAt));
    makeCell(row, notification.read ? "Read" : "Unread");
    const actionCell = document.createElement("td");
    if (!notification.read) {
      actionCell.append(makeAction("Mark read", () => markNotificationRead(notification), `Mark alert ${notification.id} as read`));
    } else {
      actionCell.textContent = "—";
    }
    row.append(actionCell);
    tbody.append(row);
  });
}

function renderAudit() {
  const tbody = document.getElementById("auditRows");
  tbody.replaceChildren();
  if (!state.operationData.audit.length) {
    renderOperationMessage(tbody, 5, "No audit entries have been recorded.");
    return;
  }
  state.operationData.audit.forEach(entry => {
    const row = document.createElement("tr");
    makeCell(row, entry.username || "system");
    makeCell(row, entry.action || "—");
    makeCell(row, `${entry.entityType || "—"}${entry.entityId ? ` #${entry.entityId}` : ""}`);
    makeCell(row, entry.details || "—");
    makeCell(row, formatDateTime(entry.createdAt));
    tbody.append(row);
  });
}

async function loadOperationProducts() {
  await loadAllItems();
  const productOptions = state.allItems;
  ["purchaseProduct", "saleProduct", "batchProduct"].forEach(id => {
    setSelectOptions(
      document.getElementById(id),
      "Select a product",
      productOptions,
      item => item.productId,
      item => `${itemName(item)} (${item.productId}) · ${Number(item.quantity || 0)} in stock`
    );
  });
}

async function loadSupplierOrders() {
  const [suppliers, orders] = await Promise.all([
    requestJson(`${API_ROOT}/operations/suppliers`),
    requestJson(`${API_ROOT}/operations/purchase-orders`)
  ]);
  if (!Array.isArray(suppliers) || !Array.isArray(orders)) {
    throw new Error("The server returned incomplete supplier or order data.");
  }
  state.operationData.suppliers = suppliers;
  state.operationData.orders = orders;
  setSelectOptions(
    document.getElementById("purchaseSupplier"),
    "Select a supplier",
    suppliers,
    supplier => supplier.id,
    supplier => supplier.name
  );
  renderSuppliers();
  renderPurchaseOrders();
}

async function loadBatches(productId) {
  if (!productId) {
    renderOperationMessage(document.getElementById("batchRows"), 4, "Select a product to view batches.");
    return;
  }
  const batches = await requestJson(`${API_ROOT}/operations/batches/${encodeURIComponent(productId)}`);
  if (!Array.isArray(batches)) throw new Error("The server did not return batch records.");
  renderBatches(batches);
}

async function loadOperationsTab(tab) {
  if (!canUseOperationsTab(tab)) return;
  state.operationsTab = tab;
  document.querySelectorAll("[data-operations-tab]").forEach(button => {
    button.classList.toggle("active", button.dataset.operationsTab === tab);
  });
  document.getElementById("operationsSuppliersPanel").hidden = tab !== "suppliers";
  document.getElementById("operationsSalesPanel").hidden = tab !== "sales";
  document.getElementById("operationsStoragePanel").hidden = tab !== "storage";
  document.getElementById("operationsAlertsPanel").hidden = tab !== "alerts";
  try {
    if (tab === "suppliers") {
      await Promise.all([loadSupplierOrders(), loadOperationProducts()]);
    } else if (tab === "sales") {
      const [sales] = await Promise.all([
        requestJson(`${API_ROOT}/operations/sales`),
        loadOperationProducts()
      ]);
      if (!Array.isArray(sales)) throw new Error("The server did not return sales records.");
      state.operationData.sales = sales;
      renderSales();
    } else if (tab === "storage") {
      const [locations] = await Promise.all([
        requestJson(`${API_ROOT}/operations/locations`),
        loadOperationProducts()
      ]);
      if (!Array.isArray(locations)) throw new Error("The server did not return locations.");
      state.operationData.locations = locations;
      renderLocations();
      const selectedProduct = document.getElementById("batchProduct").value
        || state.allItems[0]?.productId
        || "";
      document.getElementById("batchProduct").value = selectedProduct;
      await loadBatches(selectedProduct);
    } else {
      const [notifications, audit] = await Promise.all([
        requestJson(`${API_ROOT}/operations/notifications`),
        requestJson(`${API_ROOT}/operations/audit`)
      ]);
      if (!Array.isArray(notifications) || !Array.isArray(audit)) {
        throw new Error("The server returned incomplete alert or audit data.");
      }
      state.operationData.notifications = notifications;
      state.operationData.audit = audit;
      renderNotifications();
      renderAudit();
    }
  } catch (error) {
    showToast(`Unable to load operations: ${error.message}`, true);
  }
}

function openReceiveDialog(order) {
  const remaining = Number(order.quantity) - Number(order.receivedQuantity || 0);
  if (remaining < 1) return;
  document.getElementById("receiveOrderId").value = order.id;
  document.getElementById("receiveQuantity").value = remaining;
  document.getElementById("receiveQuantity").max = remaining;
  document.getElementById("receiveBatchNumber").value = "";
  document.getElementById("receiveExpiryDate").value = "";
  document.getElementById("receiveFormError").hidden = true;
  document.getElementById("receiveFormError").textContent = "";
  document.getElementById("receiveDialogSubtitle").textContent = `${order.productId} · ${remaining} remaining`;
  elements.receiveDialog.showModal();
  document.getElementById("receiveQuantity").focus();
}

async function submitOperation(event, formId, errorId, action, successMessage) {
  event.preventDefault();
  const form = document.getElementById(formId);
  const error = document.getElementById(errorId);
  const button = form.querySelector("button[type='submit']");
  error.hidden = true;
  error.textContent = "";
  button.disabled = true;
  try {
    await action();
    form.reset();
    showToast(successMessage);
  } catch (exception) {
    error.textContent = exception.message;
    error.hidden = false;
  } finally {
    button.disabled = false;
  }
}

async function addSupplier(event) {
  await submitOperation(event, "supplierForm", "supplierFormError", async () => {
    await requestJson(`${API_ROOT}/operations/suppliers`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: document.getElementById("supplierName").value.trim(),
        email: document.getElementById("supplierEmail").value.trim() || null,
        phone: document.getElementById("supplierPhone").value.trim() || null,
        address: document.getElementById("supplierAddress").value.trim() || null
      })
    });
    await loadSupplierOrders();
  }, "Supplier added.");
}

async function addPurchaseOrder(event) {
  await submitOperation(event, "purchaseOrderForm", "purchaseOrderFormError", async () => {
    const quantity = Number(document.getElementById("purchaseQuantity").value);
    if (!Number.isInteger(quantity) || quantity < 1) throw new Error("Order quantity must be a whole number greater than zero.");
    await requestJson(`${API_ROOT}/operations/purchase-orders`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        supplierId: Number(document.getElementById("purchaseSupplier").value),
        productId: document.getElementById("purchaseProduct").value,
        quantity
      })
    });
    await loadSupplierOrders();
  }, "Purchase order created.");
}

async function receivePurchaseOrder(event) {
  event.preventDefault();
  const error = document.getElementById("receiveFormError");
  const button = document.getElementById("receiveSubmitButton");
  const quantity = Number(document.getElementById("receiveQuantity").value);
  const maximum = Number(document.getElementById("receiveQuantity").max);
  error.hidden = true;
  error.textContent = "";
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > maximum) {
    error.textContent = `Enter a whole number from 1 to ${maximum}.`;
    error.hidden = false;
    return;
  }
  button.disabled = true;
  try {
    await requestJson(`${API_ROOT}/operations/purchase-orders/${encodeURIComponent(document.getElementById("receiveOrderId").value)}/receive`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        quantity,
        batchNumber: document.getElementById("receiveBatchNumber").value.trim() || null,
        expiryDate: document.getElementById("receiveExpiryDate").value || null
      })
    });
    elements.receiveDialog.close();
    await Promise.all([loadSupplierOrders(), loadInventory()]);
    showToast("Purchase order receipt recorded.");
  } catch (exception) {
    error.textContent = exception.message;
    error.hidden = false;
  } finally {
    button.disabled = false;
  }
}

async function addSale(event) {
  await submitOperation(event, "saleForm", "saleFormError", async () => {
    const quantity = Number(document.getElementById("saleQuantity").value);
    if (!Number.isInteger(quantity) || quantity < 1) throw new Error("Sale quantity must be a whole number greater than zero.");
    await requestJson(`${API_ROOT}/operations/sales`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        customerName: document.getElementById("saleCustomer").value.trim(),
        productId: document.getElementById("saleProduct").value,
        quantity
      })
    });
    const [sales] = await Promise.all([
      requestJson(`${API_ROOT}/operations/sales`),
      loadInventory()
    ]);
    state.operationData.sales = sales;
    renderSales();
  }, "Sale recorded and stock updated.");
}

async function addLocation(event) {
  await submitOperation(event, "locationForm", "locationFormError", async () => {
    await requestJson(`${API_ROOT}/operations/locations`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code: document.getElementById("locationCode").value.trim(),
        warehouse: document.getElementById("locationWarehouse").value.trim() || null,
        rack: document.getElementById("locationRack").value.trim() || null,
        bin: document.getElementById("locationBin").value.trim() || null
      })
    });
    const updated = await requestJson(`${API_ROOT}/operations/locations`);
    if (!Array.isArray(updated)) throw new Error("The server did not return locations.");
    state.operationData.locations = updated;
    renderLocations();
  }, "Inventory location added.");
}

async function addBatch(event) {
  await submitOperation(event, "batchForm", "batchFormError", async () => {
    const quantity = Number(document.getElementById("batchQuantity").value);
    if (!Number.isInteger(quantity) || quantity < 0) throw new Error("Batch quantity must be a non-negative whole number.");
    const productId = document.getElementById("batchProduct").value;
    await requestJson(`${API_ROOT}/operations/batches`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        productId,
        batchNumber: document.getElementById("batchNumber").value.trim(),
        quantity,
        expiryDate: document.getElementById("batchExpiry").value || null
      })
    });
    await loadBatches(productId);
  }, "Stock batch added.");
}

async function markNotificationRead(notification) {
  try {
    await requestJson(`${API_ROOT}/operations/notifications/${encodeURIComponent(notification.id)}/read`, { method: "POST" });
    await loadOperationsTab("alerts");
  } catch (error) {
    showToast(`Unable to update alert: ${error.message}`, true);
  }
}

async function generateNotifications() {
  const button = document.getElementById("generateNotificationsButton");
  button.disabled = true;
  try {
    const data = await requestJson(`${API_ROOT}/operations/notifications/generate`, { method: "POST" });
    await loadOperationsTab("alerts");
    showToast(`${data.created} alerts generated.`);
  } catch (error) {
    showToast(`Unable to generate alerts: ${error.message}`, true);
  } finally {
    button.disabled = false;
  }
}

function configureOperationsAccess() {
  const availableTabs = Object.keys(OPERATION_ROLES).filter(tab => canUseOperationsTab(tab));
  document.getElementById("operationsNav").hidden = availableTabs.length === 0;
  document.querySelectorAll("[data-operations-tab]").forEach(button => {
    button.hidden = !canUseOperationsTab(button.dataset.operationsTab);
  });
  if (!canUseOperationsTab(state.operationsTab)) {
    state.operationsTab = availableTabs[0] || "suppliers";
  }
}

async function refreshCsrfToken() {
  const data = await requestJson(`${API_ROOT}/auth/csrf`);
  state.csrfToken = data.token;
}

function showLogin() {
  state.user = null;
  document.getElementById("appShell").hidden = true;
  window.location.replace("login.html");
}

function showAuthenticated(user) {
  state.user = user;
  document.getElementById("appShell").hidden = false;
  document.getElementById("adminMessagesNav").hidden = user.role !== "ADMIN";
  configureOperationsAccess();
  document.getElementById("sessionLabel").textContent = `${user.username} · ${user.role}`;
  setView("dashboard");
  loadInventory();
  window.clearInterval(state.notificationTimer);
  state.notificationTimer = window.setInterval(loadUserNotifications, 30000);
}

async function initializeSession() {
  try {
    const session = await requestJson(`${API_ROOT}/auth/me`);
    await refreshCsrfToken();
    showAuthenticated(session);
  } catch (error) {
    if (error.status === 401) {
      window.location.replace("login.html");
      return;
    }
    showToast(`Unable to verify your session: ${error.message}`, true);
  }
}

async function signOut() {
  try {
    await requestJson(`${API_ROOT}/auth/logout`, { method: "POST" });
  } catch (error) {
    showToast(`Sign out failed: ${error.message}`, true);
    return;
  }
  window.clearInterval(state.notificationTimer);
  window.location.replace("login.html");
}

function clearContactErrors(form, formErrorId, prefix) {
  form.querySelectorAll(".field").forEach(field => field.classList.remove("has-error"));
  form.querySelectorAll(".field-error").forEach(error => { error.textContent = ""; });
  const formError = document.getElementById(formErrorId);
  formError.hidden = true;
  formError.textContent = "";
}

async function submitContact(event, form, fields, formErrorId, prefix) {
  event.preventDefault();
  clearContactErrors(form, formErrorId, prefix);
  const values = Object.fromEntries(Object.entries(fields).map(([key, id]) => [key, document.getElementById(id).value.trim()]));
  const missingField = Object.entries(values).find(([, value]) => !value)?.[0];
  if (missingField) {
    showFieldError(form, missingField, `${missingField[0].toUpperCase()}${missingField.slice(1)} is required.`, prefix);
    return;
  }
  try {
    if (!state.csrfToken) await refreshCsrfToken();
    const result = await requestJson(`${API_ROOT}/contact`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(values)
    });
    form.reset();
    showToast(result.message || "Your message was sent.");
  } catch (error) {
    const normalized = error.message.toLowerCase();
    const fieldEntry = Object.entries(fields).find(([key]) => normalized.includes(key.toLowerCase()));
    if (fieldEntry && showFieldError(form, fieldEntry[0], error.message, prefix)) return;
    const formError = document.getElementById(formErrorId);
    formError.textContent = error.message;
    formError.hidden = false;
  }
}

async function loadContactMessages() {
  const container = elements.messages;
  container.replaceChildren();
  elements.messagesCount.textContent = "Loading contact messages...";
  try {
    const data = await requestJson(`${API_ROOT}/contact/messages`);
    elements.messagesCount.textContent = `${Number(data.count || 0).toLocaleString("en-IN")} messages`;
    if (!data.messages.length) {
      const empty = document.createElement("p");
      empty.className = "message-empty";
      empty.textContent = "No contact messages yet.";
      container.append(empty);
      return;
    }
    data.messages.forEach(message => {
      const article = document.createElement("article");
      article.className = "contact-message";
      const heading = document.createElement("div");
      heading.className = "contact-message-heading";
      const identity = document.createElement("div");
      const name = document.createElement("h2");
      name.textContent = message.name;
      const email = document.createElement("a");
      email.href = `mailto:${message.email}`;
      email.textContent = message.email;
      identity.append(name, email);
      const date = document.createElement("time");
      date.dateTime = message.createdAt;
      date.textContent = formatDateTime(message.createdAt);
      heading.append(identity, date);
      const body = document.createElement("p");
      body.textContent = message.message;
      article.append(heading, body);
      container.append(article);
    });
  } catch (error) {
    elements.messagesCount.textContent = "Contact messages unavailable";
    const message = document.createElement("p");
    message.className = "message-empty";
    message.textContent = error.message;
    container.append(message);
  }
}

function setView(view) {
  if (view === "messages" && state.user?.role !== "ADMIN") return;
  if (view === "operations" && !Object.keys(OPERATION_ROLES).some(canUseOperationsTab)) return;
  state.view = view;
  document.getElementById("dashboardView").hidden = !["dashboard", "inventory"].includes(view);
  document.getElementById("historyView").hidden = view !== "history";
  document.getElementById("operationsView").hidden = view !== "operations";
  document.getElementById("contactView").hidden = view !== "contact";
  document.getElementById("messagesView").hidden = view !== "messages";
  document.querySelectorAll(".nav-link[data-view]").forEach(button => {
    button.classList.toggle("active", button.dataset.view === view);
  });
  if (view === "history") loadHistory();
  else if (view === "dashboard") loadUserNotifications();
  else if (view === "operations") loadOperationsTab(state.operationsTab);
  else if (view === "messages" && state.user?.role === "ADMIN") loadContactMessages();
  else if (view === "inventory") document.getElementById("inventorySection").scrollIntoView({ block: "start" });
  else window.scrollTo({ top: 0, behavior: "smooth" });
}

function refreshOnFilterChange() {
  state.currentPage = 0;
  loadInventory();
}

document.querySelectorAll(".nav-link[data-view]").forEach(button => {
  button.addEventListener("click", () => setView(button.dataset.view));
});
document.querySelectorAll(".nav-link[data-movement]").forEach(button => {
  button.addEventListener("click", () => openMovementDialog(button.dataset.movement));
});
document.getElementById("addItemButton").addEventListener("click", () => openItemDialog());
document.getElementById("refreshHistoryButton").addEventListener("click", loadHistory);
document.getElementById("refreshUserNotificationsButton").addEventListener("click", loadUserNotifications);
document.getElementById("refreshMessagesButton").addEventListener("click", loadContactMessages);
document.querySelectorAll("[data-operations-tab]").forEach(button => {
  button.addEventListener("click", () => loadOperationsTab(button.dataset.operationsTab));
});
document.getElementById("supplierForm").addEventListener("submit", addSupplier);
document.getElementById("purchaseOrderForm").addEventListener("submit", addPurchaseOrder);
document.getElementById("receiveForm").addEventListener("submit", receivePurchaseOrder);
document.getElementById("saleForm").addEventListener("submit", addSale);
document.getElementById("locationForm").addEventListener("submit", addLocation);
document.getElementById("batchForm").addEventListener("submit", addBatch);
document.getElementById("batchProduct").addEventListener("change", event => {
  loadBatches(event.target.value).catch(error => showToast(`Unable to load batches: ${error.message}`, true));
});
document.getElementById("exportInventoryButton").addEventListener("click", () => window.open(`${API_ROOT}/operations/export/inventory.csv`, "_blank", "noopener"));
document.getElementById("exportMovementsButton").addEventListener("click", () => window.open(`${API_ROOT}/operations/export/movements.csv`, "_blank", "noopener"));
document.getElementById("generateNotificationsButton").addEventListener("click", generateNotifications);
document.getElementById("logoutButton").addEventListener("click", signOut);
document.getElementById("contactForm").addEventListener("submit", event => submitContact(
  event,
  document.getElementById("contactForm"),
  { name: "contactName", email: "contactEmail", message: "contactMessage" },
  "contactFormError",
  "contact-error-"
));
document.getElementById("previousPage").addEventListener("click", () => {
  if (state.currentPage > 0) {
    state.currentPage -= 1;
    loadInventory();
  }
});
document.getElementById("nextPage").addEventListener("click", () => {
  if (state.currentPage < state.totalPages - 1) {
    state.currentPage += 1;
    loadInventory();
  }
});
elements.search.addEventListener("input", () => {
  window.clearTimeout(state.searchTimer);
  state.searchTimer = window.setTimeout(refreshOnFilterChange, 250);
});
elements.sort.addEventListener("change", refreshOnFilterChange);
elements.category.addEventListener("change", refreshOnFilterChange);
elements.lowStock.addEventListener("change", refreshOnFilterChange);
elements.itemForm.addEventListener("submit", saveItem);
elements.movementForm.addEventListener("submit", saveMovement);
document.querySelectorAll("[data-close-dialog]").forEach(button => {
  button.addEventListener("click", () => document.getElementById(button.dataset.closeDialog).close());
});
document.querySelectorAll("dialog").forEach(dialog => {
  dialog.addEventListener("click", event => {
    if (event.target === dialog) dialog.close();
  });
});

document.getElementById("todayLabel").textContent = new Intl.DateTimeFormat("en-IN", {
  weekday: "short", day: "numeric", month: "short", year: "numeric"
}).format(new Date());

initializeSession();
