const storage = {
  get(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key)) ?? fallback; }
    catch { return fallback; }
  },
  set(key, value) { localStorage.setItem(key, JSON.stringify(value)); }
};

const state = {
  user: storage.get("paylow_user", null),
  balance: storage.get("paylow_balance", 0),
  cards: storage.get("paylow_cards", []),
  transactions: storage.get("paylow_transactions", []),
  adminBalances: storage.get("paylow_admin_balances", {
    1: 125000, 2: 480000, 3: 0, 4: 315000
  }),
  adminUsers: storage.get("paylow_admin_users", [
    { id: 1, name: "Алина Рахимова", phone: "+998 90 111 22 33", status: "active" },
    { id: 2, name: "Дмитрий Иванов", phone: "+998 93 222 33 44", status: "active" },
    { id: 3, name: "Сардор Усманов", phone: "+998 99 333 44 55", status: "blocked" },
    { id: 4, name: "Малика Азимова", phone: "+998 97 444 55 66", status: "active" }
  ])
};

const $ = (selector, scope = document) => scope.querySelector(selector);
const $$ = (selector, scope = document) => [...scope.querySelectorAll(selector)];

function formatUZS(amount) {
  return new Intl.NumberFormat("ru-RU").format(amount) + " UZS";
}

function formatDate(iso) {
  return new Intl.DateTimeFormat("ru-RU", {
    day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit"
  }).format(new Date(iso));
}

function saveState() {
  storage.set("paylow_user", state.user);
  storage.set("paylow_balance", state.balance);
  storage.set("paylow_cards", state.cards);
  storage.set("paylow_transactions", state.transactions);
  storage.set("paylow_admin_balances", state.adminBalances);
  storage.set("paylow_admin_users", state.adminUsers);
}

function showToast(message) {
  const toast = $("#toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.classList.remove("show"), 2800);
}

function openModal(html) {
  $("#modalContent").innerHTML = html;
  $("#modalBackdrop").classList.add("open");
  $("#modalBackdrop").setAttribute("aria-hidden", "false");
}

function closeModal() {
  $("#modalBackdrop").classList.remove("open");
  $("#modalBackdrop").setAttribute("aria-hidden", "true");
}

function switchView(viewName) {
  $$(".view").forEach(view => view.classList.remove("active"));
  $$(".nav-item").forEach(item => item.classList.remove("active"));
  const map = {
    main: "mainView",
    payments: "paymentsView",
    history: "historyView",
    cards: "cardsView",
    admin: "adminView"
  };
  $("#" + map[viewName]).classList.add("active");
  const nav = $(`.nav-item[data-view="${viewName}"]`);
  if (nav) nav.classList.add("active");
  const titles = { main: "Главная", payments: "Платежи", history: "История", cards: "Карты", admin: "Админ-панель" };
  $("#pageTitle").textContent = titles[viewName];
  $("#sidebar").classList.remove("open");
  if (viewName === "admin") renderAdmin($("#userSearch").value);
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function updateUserUI() {
  if (state.user) {
    const name = state.user.name || "Пользователь";
    const initial = name.trim().charAt(0).toUpperCase();
    $("#sidebarName").textContent = name;
    $("#sidebarPhone").textContent = state.user.phone || "";
    $("#sidebarAvatar").textContent = initial;
    $("#topAvatar").textContent = initial;
  } else {
    $("#sidebarName").textContent = "Аккаунт";
    $("#sidebarPhone").textContent = "Войти";
    $("#sidebarAvatar").textContent = "A";
    $("#topAvatar").textContent = "A";
  }
  $("#balanceValue").innerHTML = formatUZS(state.balance).replace(" UZS", ' <span>UZS</span>');
  renderTransactions();
  renderCards();
}

function requireAuth() {
  if (state.user) return true;
  openAuth("login");
  return false;
}

function openAuth(mode = "login") {
  const registering = mode === "register";
  openModal(`
    <div class="modal-body">
      <h2 id="modalTitle">${registering ? "Создать аккаунт" : "Вход в PayLow"}</h2>
      <p class="subtitle">${registering ? "Заполните данные для регистрации" : "Введите номер телефона"}</p>
      <form class="form" id="authForm">
        ${registering ? '<label class="field"><span>Имя и фамилия</span><input name="name" type="text" placeholder="Алексей Иванов" required minlength="2"></label>' : ""}
        <label class="field"><span>Номер телефона</span><input name="phone" type="tel" inputmode="tel" placeholder="+998 90 123 45 67" required></label>
        <label class="field"><span>Пароль</span><input name="password" type="password" placeholder="Минимум 6 символов" required minlength="6"></label>
        <button class="primary-button" type="submit">${registering ? "Зарегистрироваться" : "Войти"}</button>
      </form>
      <p class="auth-switch">${registering ? "Уже есть аккаунт?" : "Нет аккаунта?"}
        <button type="button" data-auth-mode="${registering ? "login" : "register"}">${registering ? "Войти" : "Создать"}</button>
      </p>
    </div>
  `);
  $("#authForm").addEventListener("submit", event => {
    event.preventDefault();
  });
  // Fix submit handler with DOM access after render
  $("#authForm").onsubmit = event => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const phone = String(data.get("phone")).trim();
    const password = String(data.get("password"));
    if (registering) {
      state.user = { name: String(data.get("name")).trim(), phone, password };
      state.balance = 250000;
      saveState();
      closeModal();
      updateUserUI();
      renderAdmin();
      showToast("Аккаунт создан");
    } else {
      if (state.user && state.user.phone === phone && state.user.password === password) {
        closeModal();
        updateUserUI();
        showToast("Вы вошли в аккаунт");
      } else if (!state.user) {
        showToast("Сначала создайте аккаунт");
      } else {
        showToast("Неверный номер или пароль");
      }
    }
  };
}

function openAddCard() {
  if (!requireAuth()) return;
  openModal(`
    <div class="modal-body">
      <h2 id="modalTitle">Добавить карту</h2>
      <p class="subtitle">Данные карты сохранятся только в этом браузере</p>
      <form class="form" id="addCardForm">
        <label class="field"><span>Номер карты</span><input name="number" inputmode="numeric" maxlength="19" placeholder="8600 1234 5678 9012" required></label>
        <div class="form-row">
          <label class="field"><span>Срок</span><input name="expiry" maxlength="5" placeholder="12/30" required></label>
          <label class="field"><span>Имя владельца</span><input name="name" placeholder="IVAN IVANOV" required></label>
        </div>
        <button class="primary-button" type="submit">Добавить карту</button>
      </form>
      <div class="secure-note"><span>🔒</span> Демонстрационная форма без реального списания</div>
    </div>
  `);
  const numberInput = $("[name=number]");
  numberInput.addEventListener("input", () => {
    const digits = numberInput.value.replace(/\D/g, "").slice(0, 16);
    numberInput.value = digits.replace(/(\d{4})(?=\d)/g, "$1 ");
  });
  $("#addCardForm").onsubmit = event => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const number = String(data.get("number")).replace(/\s/g, "");
    if (!/^\d{16}$/.test(number)) {
      showToast("Введите 16 цифр карты");
      return;
    }
    state.cards.push({
      number,
      expiry: String(data.get("expiry")),
      name: String(data.get("name")),
      id: Date.now()
    });
    saveState();
    closeModal();
    updateUserUI();
    showToast("Карта добавлена");
  };
}

function openTopup() {
  if (!requireAuth()) return;
  openModal(`
    <div class="modal-body">
      <h2 id="modalTitle">Пополнить баланс</h2>
      <p class="subtitle">Тестовое пополнение для демонстрации</p>
      <form class="form" id="topupForm">
        <label class="field"><span>Сумма</span><input name="amount" type="number" min="1000" step="1000" placeholder="50000" required></label>
        <button class="primary-button" type="submit">Пополнить</button>
      </form>
    </div>
  `);
  $("#topupForm").onsubmit = event => {
    event.preventDefault();
    const amount = Number(new FormData(event.currentTarget).get("amount"));
    state.balance += amount;
    state.transactions.unshift({
      id: Date.now(), title: "Пополнение баланса", detail: "Через PayLow",
      amount, type: "income", date: new Date().toISOString()
    });
    saveState();
    closeModal();
    updateUserUI();
    showToast("Баланс пополнен");
  };
}

function openTransfer() {
  if (!requireAuth()) return;
  openModal(`
    <div class="modal-body">
      <h2 id="modalTitle">Перевод</h2>
      <p class="subtitle">Перевод на номер телефона или карту</p>
      <form class="form" id="transferForm">
        <label class="field"><span>Получатель</span><input name="recipient" placeholder="+998 90 123 45 67" required></label>
        <label class="field"><span>Сумма</span><input name="amount" type="number" min="1000" step="1000" placeholder="25000" required></label>
        <button class="primary-button" type="submit">Перевести</button>
      </form>
    </div>
  `);
  $("#transferForm").onsubmit = event => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const amount = Number(data.get("amount"));
    if (amount > state.balance) {
      showToast("Недостаточно средств");
      return;
    }
    state.balance -= amount;
    state.transactions.unshift({
      id: Date.now(), title: "Перевод",
      detail: String(data.get("recipient")), amount, type: "expense", date: new Date().toISOString()
    });
    saveState();
    closeModal();
    updateUserUI();
    showToast("Перевод выполнен");
  };
}

function openPayment(service = "Услуга") {
  if (!requireAuth()) return;
  openModal(`
    <div class="modal-body">
      <h2 id="modalTitle">${service}</h2>
      <p class="subtitle">Введите реквизиты для оплаты</p>
      <form class="form" id="paymentForm">
        <label class="field"><span>Номер абонента / лицевого счёта</span><input name="account" placeholder="Введите номер" required></label>
        <label class="field"><span>Сумма</span><input name="amount" type="number" min="1000" step="1000" placeholder="30000" required></label>
        <button class="primary-button" type="submit">Оплатить</button>
      </form>
      <div class="secure-note"><span>🔒</span> Безопасная демонстрационная оплата</div>
    </div>
  `);
  $("#paymentForm").onsubmit = event => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const amount = Number(data.get("amount"));
    if (amount > state.balance) {
      showToast("Недостаточно средств");
      return;
    }
    state.balance -= amount;
    state.transactions.unshift({
      id: Date.now(), title: service,
      detail: "Счёт " + String(data.get("account")), amount, type: "expense", date: new Date().toISOString()
    });
    saveState();
    closeModal();
    updateUserUI();
    showToast("Оплата выполнена");
  };
}

function openProfile() {
  if (!requireAuth()) return;
  openModal(`
    <div class="modal-body">
      <h2 id="modalTitle">Профиль</h2>
      <p class="subtitle">Ваши данные в PayLow</p>
      <div class="form">
        <label class="field"><span>Имя</span><input value="${state.user.name}" readonly></label>
        <label class="field"><span>Телефон</span><input value="${state.user.phone}" readonly></label>
        <button class="primary-button" type="button" id="logoutButton">Выйти</button>
      </div>
    </div>
  `);
  $("#logoutButton").onclick = () => {
    state.user = null;
    saveState();
    closeModal();
    updateUserUI();
    showToast("Вы вышли из аккаунта");
  };
}

function renderTransactions(filter = "all") {
  const filtered = state.transactions.filter(item => filter === "all" || item.type === filter);
  const html = filtered.length ? filtered.map(item => `
    <div class="transaction">
      <span class="transaction-icon">${item.type === "income" ? "+" : "↗"}</span>
      <span class="transaction-info"><strong>${item.title}</strong><small>${item.detail} · ${formatDate(item.date)}</small></span>
      <span class="transaction-amount ${item.type}">${item.type === "income" ? "+" : "−"}${formatUZS(item.amount)}</span>
    </div>
  `).join("") : `<div class="empty-state"><span class="empty-icon">↗</span><p>Операций пока нет</p></div>`;
  $("#recentTransactions").innerHTML = html;
  $("#historyTransactions").innerHTML = html;
}

function renderCards() {
  if (!state.cards.length) {
    $("#cardsPreview").innerHTML = `<div class="empty-card"><span>＋</span><p>Добавьте карту</p></div>`;
    $("#cardsGrid").innerHTML = `<button class="empty-card large" type="button" data-action="add-card"><span>＋</span><p>Добавить карту</p></button>`;
    return;
  }
  const cards = state.cards.map(card => `
    <div class="bank-card">
      <div class="card-top"><span class="chip"></span><strong>PayLow</strong></div>
      <div class="card-number">•••• •••• •••• ${card.number.slice(-4)}</div>
      <div class="card-name">${card.name} &nbsp; ${card.expiry}</div>
    </div>
  `).join("");
  $("#cardsPreview").innerHTML = cards;
  $("#cardsGrid").innerHTML = cards + `<button class="empty-card large" type="button" data-action="add-card"><span>＋</span><p>Добавить карту</p></button>`;
}

function getAdminUserBalance(user) {
  if (user.id === "current") return state.balance;
  return Number(state.adminBalances[user.id] ?? 0);
}

function openAdminUser(userId) {
  const isNew = userId === "new";
  let user = null;
  if (!isNew) {
    user = userId === "current"
      ? { id: "current", name: state.user?.name || "Пользователь", phone: state.user?.phone || "", status: "active" }
      : state.adminUsers.find(item => item.id === userId);
  }
  if (!isNew && !user) return;

  openModal(`
    <div class="modal-body">
      <h2 id="modalTitle">${isNew ? "Новый пользователь" : "Управление пользователем"}</h2>
      <p class="subtitle">${isNew ? "Создайте аккаунт в админ-панели" : "Изменяйте данные и баланс пользователя"}</p>
      <form class="form" id="adminUserForm">
        <label class="field"><span>Имя и фамилия</span><input name="name" value="${isNew ? "" : user.name}" placeholder="Имя пользователя" required minlength="2"></label>
        <label class="field"><span>Номер телефона</span><input name="phone" type="tel" value="${isNew ? "" : user.phone}" placeholder="+998 90 123 45 67" required></label>
        <div class="form-row">
          <label class="field"><span>Операция с балансом</span>
            <select name="balanceMode">
              <option value="set">Установить</option>
              <option value="add">Пополнить</option>
              <option value="remove">Списать</option>
            </select>
          </label>
          <label class="field"><span>Сумма, UZS</span><input name="balance" type="number" min="0" step="1000" value="0" required></label>
        </div>
        ${isNew ? "" : `
          <label class="field"><span>Статус</span>
            <select name="status">
              <option value="active" ${user.status === "active" ? "selected" : ""}>Активен</option>
              <option value="blocked" ${user.status === "blocked" ? "selected" : ""}>Заблокирован</option>
            </select>
          </label>
        `}
        <button class="primary-button" type="submit">${isNew ? "Добавить пользователя" : "Сохранить изменения"}</button>
      </form>
      ${isNew ? "" : `<button class="danger-button" type="button" id="deleteAdminUser">Удалить пользователя</button>`}
    </div>
  `);

  $("#adminUserForm").onsubmit = event => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const name = String(data.get("name")).trim();
    const phone = String(data.get("phone")).trim();
    const balanceValue = Math.max(0, Number(data.get("balance")) || 0);
    const balanceMode = String(data.get("balanceMode"));
    let balance = balanceValue;
    if (!isNew) {
      const currentBalance = getAdminUserBalance(user);
      if (balanceMode === "add") balance = currentBalance + balanceValue;
      if (balanceMode === "remove") balance = Math.max(0, currentBalance - balanceValue);
    }
    if (isNew) {
      const id = Date.now();
      state.adminUsers.push({ id, name, phone, status: "active" });
      state.adminBalances[id] = balance;
    } else if (userId === "current") {
      if (state.user) {
        state.user.name = name;
        state.user.phone = phone;
        state.balance = balance;
      }
    } else {
      user.name = name;
      user.phone = phone;
      user.status = String(data.get("status"));
      state.adminBalances[user.id] = balance;
    }
    saveState();
    closeModal();
    updateUserUI();
    renderAdmin($("#userSearch").value);
    showToast(isNew ? "Пользователь добавлен" : "Изменения сохранены");
  };

  if (!isNew) {
    $("#deleteAdminUser").onclick = () => {
      if (userId === "current") {
        state.user = null;
        state.balance = 0;
      } else {
        state.adminUsers = state.adminUsers.filter(item => item.id !== userId);
        delete state.adminBalances[userId];
      }
      saveState();
      closeModal();
      updateUserUI();
      renderAdmin($("#userSearch").value);
      showToast("Пользователь удалён");
    };
  }
}

function renderAdmin(search = "") {
  let users = state.adminUsers;
  if (state.user) {
    const current = {
      id: "current",
      name: state.user.name,
      phone: state.user.phone,
      status: "active"
    };
    users = [current, ...users.filter(user => user.phone !== state.user.phone)];
  }

  const query = search.trim().toLowerCase();
  const filtered = users.filter(user =>
    user.name.toLowerCase().includes(query) ||
    user.phone.toLowerCase().includes(query)
  );

  $("#adminUsersCount").textContent = String(users.length);
  $("#adminCardsCount").textContent = String(state.cards.length);
  $("#adminOperations").textContent = String(state.transactions.length);
  const turnover = state.transactions
    .filter(item => item.type === "income")
    .reduce((sum, item) => sum + item.amount, 0);
  $("#adminTurnover").textContent = formatUZS(turnover);

  $("#adminUsersTable").innerHTML = filtered.map(user => `
    <tr>
      <td><span class="table-user"><span class="table-avatar">${user.name.charAt(0).toUpperCase()}</span><strong>${user.name}</strong></span></td>
      <td>${user.phone}</td>
      <td><strong>${formatUZS(getAdminUserBalance(user))}</strong></td>
      <td><span class="status-badge ${user.status === "blocked" ? "blocked" : ""}">${user.status === "blocked" ? "Заблокирован" : "Активен"}</span></td>
      <td><button class="user-action" type="button" data-edit-admin-user="${user.id}" aria-label="Управлять пользователем">•••</button></td>
    </tr>
  `).join("") || `<tr><td colspan="5">Пользователи не найдены</td></tr>`;

  $("#adminActivity").innerHTML = state.transactions.length
    ? state.transactions.slice(0, 5).map(item => `
      <div class="activity-row">
        <span>${item.type === "income" ? "+" : "↗"}</span>
        <div><strong>${item.title}</strong><small>${formatDate(item.date)}</small></div>
        <b class="${item.type}">${item.type === "income" ? "+" : "−"}${formatUZS(item.amount)}</b>
      </div>
    `).join("")
    : `<div class="empty-state"><span class="empty-icon">↗</span><p>Операций пока нет</p></div>`;
}

document.addEventListener("click", event => {
  const viewButton = event.target.closest("[data-view]");
  if (viewButton) switchView(viewButton.dataset.view);

  const editAdminUserButton = event.target.closest("[data-edit-admin-user]");
  if (editAdminUserButton) {
    const rawId = editAdminUserButton.dataset.editAdminUser;
    openAdminUser(rawId === "current" ? "current" : Number(rawId));
  }

  const authButton = event.target.closest("[data-auth-mode]");
  if (authButton) openAuth(authButton.dataset.authMode);

  const serviceButton = event.target.closest("[data-service]");
  if (serviceButton) openPayment(serviceButton.dataset.service);

  const actionButton = event.target.closest("[data-action]");
  if (!actionButton) return;
  const action = actionButton.dataset.action;
  if (action === "close-modal") closeModal();
  if (action === "home") switchView("main");
  if (action === "topup") openTopup();
  if (action === "transfer") openTransfer();
  if (action === "pay") openPayment();
  if (action === "add-card") openAddCard();
  if (action === "profile") openProfile();
  if (action === "support") showToast("Поддержка: support@paylow.uz");
  if (action === "notifications") showToast("Новых уведомлений нет");
});

$("#modalBackdrop").addEventListener("click", event => {
  if (event.target === $("#modalBackdrop")) closeModal();
});

$("#menuButton").addEventListener("click", () => $("#sidebar").classList.toggle("open"));

$("#toggleBalance").addEventListener("click", event => {
  const visible = $("#balanceValue").dataset.visible !== "false";
  if (visible) {
    $("#balanceValue").dataset.visible = "false";
    $("#balanceValue").innerHTML = "•••••• ••••";
  } else {
    $("#balanceValue").dataset.visible = "true";
    $("#balanceValue").innerHTML = formatUZS(state.balance).replace(" UZS", ' <span>UZS</span>');
  }
});

$("#historyFilter").addEventListener("change", event => renderTransactions(event.target.value));

$("#userSearch").addEventListener("input", event => renderAdmin(event.target.value));
$("#adminAddUser").addEventListener("click", () => openAdminUser("new"));
$("#adminRefresh").addEventListener("click", () => {
  renderAdmin($("#userSearch").value);
  showToast("Данные админ-панели обновлены");
});

const rates = {
  USD: { USD: 1, EUR: 0.92, UZS: 12850 },
  EUR: { USD: 1.09, EUR: 1, UZS: 13970 },
  UZS: { USD: 0.000078, EUR: 0.0000716, UZS: 1 }
};

function convertCurrency() {
  const amount = Number($("#currencyAmount").value) || 0;
  const from = $("#fromCurrency").value;
  const to = $("#toCurrency").value;
  const converted = amount * rates[from][to];
  const decimals = to === "UZS" ? 0 : 2;
  $("#currencyResult").textContent = converted.toLocaleString("ru-RU", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals
  });
}

$("#currencyAmount").addEventListener("input", convertCurrency);
$("#fromCurrency").addEventListener("change", convertCurrency);
$("#toCurrency").addEventListener("change", convertCurrency);
$("#swapCurrency").addEventListener("click", () => {
  const from = $("#fromCurrency");
  const to = $("#toCurrency");
  [from.value, to.value] = [to.value, from.value];
  convertCurrency();
});
$("#cashbackButton").addEventListener("click", () => {
  showToast("Кешбэк активирован: +5% ко всем покупкам");
});

updateUserUI();