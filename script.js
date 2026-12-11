var API_TODOS = "https://6b12ca4f346a7b14ea756203.mockapi.io/api1/todos";
var API_USERS = "https://6b12ca4f346a7b14ea756203.mockapi.io/api1/users";
var MAX = 100;
var DEFAULT_PASSWORD = "1234"; // пароль, если у пользователя в API нет поля password

// стартовые задачи для каждого пользователя
var SEED_TASKS = [
  { title: "Познакомиться с приложением", category: "Учеба", priority: "normal" },
  { title: "Составить план на неделю", category: "Работа", priority: "important" },
  { title: "Купить продукты", category: "Дом", priority: "urgent" }
];

// иконки глаза (SVG, не зависят от шрифтов и эмодзи)
var EYE_SHOW = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>';
var EYE_HIDE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>';

// забавные аватарки: берём user.avatar, а если его нет или он не грузится — генерируем по имени
function fallbackAvatar(name) {
  return "https://api.dicebear.com/9.x/fun-emoji/svg?seed=" + encodeURIComponent(name || "user");
}

function setAvatar(img, user) {
  if (!img) return;
  var name = user ? user.name : "";
  img.onerror = function() {
    img.onerror = null;
    img.src = fallbackAvatar(name);
  };
  img.src = user && user.avatar ? user.avatar : fallbackAvatar(name);
}

var todos = [], usersList = [], searchQuery = "", sortOrder = "date", currentCategory = "all";
var currentUser = null;

var list = document.getElementById("list"), input = document.getElementById("input");
var counter = document.getElementById("counter"), statusEl = document.getElementById("status");
var errorEl = document.getElementById("error"), charCount = document.getElementById("charCount");

var loginBox = document.getElementById("login");
var registerBox = document.getElementById("register");
var appBox = document.getElementById("app");
var loginMode = document.getElementById("loginMode");
var loginUser = document.getElementById("loginUser");
var loginPass = document.getElementById("loginPass");
var loginError = document.getElementById("loginError");
var currentUserEl = document.getElementById("currentUser");

var regName = document.getElementById("regName");
var regEmail = document.getElementById("regEmail");
var regPass = document.getElementById("regPass");
var regError = document.getElementById("regError");
var regPass2 = document.getElementById("regPass2");
var regAvatar = document.getElementById("regAvatar");
var loginAvatar = document.getElementById("loginAvatar");
var currentAvatar = document.getElementById("currentAvatar");

function save() {
  localStorage.setItem("todos", JSON.stringify(todos));
}

function getSaved() {
  var data = localStorage.getItem("todos");
  return data ? JSON.parse(data) : null;
}

/* ---------- переключение экранов ---------- */

function hideAll() {
  if (loginBox) loginBox.style.display = "none";
  if (registerBox) registerBox.style.display = "none";
  if (appBox) appBox.style.display = "none";
}

function showLogin() {
  currentUser = null;
  sessionStorage.removeItem("userId");
  hideAll();
  loginBox.style.display = "";
  loginPass.value = "";
  loginError.textContent = "";
}

function showRegister() {
  hideAll();
  registerBox.style.display = "";
  regName.value = "";
  regEmail.value = "";
  regPass.value = "";
  regPass2.value = "";
  regError.textContent = "";
  setAvatar(regAvatar, { name: "new user" });
}

function showApp() {
  hideAll();
  appBox.style.display = "";
  if (currentUserEl) currentUserEl.textContent = currentUser.name;
  setAvatar(currentAvatar, currentUser);
  searchQuery = "";
  var s = document.getElementById("search");
  if (s) s.value = "";
  render();
}

/* ---------- список пользователей в форме входа ---------- */

// Один и тот же пользователь (value = id) показывается либо по имени, либо по email
function fillUsers(selectedId) {
  var byEmail = loginMode.value === "email";
  loginUser.innerHTML = "";
  usersList.forEach(function(user) {
    var option = document.createElement("option");
    option.value = user.id;
    if (byEmail) {
      option.textContent = user.email ? user.email : user.name + " (нет email)";
    } else {
      option.textContent = user.name;
    }
    loginUser.appendChild(option);
  });
  if (selectedId !== undefined && selectedId !== "") loginUser.value = selectedId;
  updateLoginAvatar();
}

function updateLoginAvatar() {
  var user = usersList.find(function(u) {
    return String(u.id) === String(loginUser.value);
  });
  setAvatar(loginAvatar, user || { name: "guest" });
}

/* ---------- авторизация ---------- */

function login() {
  var user = usersList.find(function(u) {
    return String(u.id) === String(loginUser.value);
  });
  if (!user) {
    loginError.textContent = "Выберите пользователя";
    return;
  }
  var correct = user.password ? String(user.password) : DEFAULT_PASSWORD;
  if (loginPass.value !== correct) {
    loginError.textContent = "Неверный пароль";
    return;
  }
  enter(user);
}

function enter(user) {
  currentUser = user;
  sessionStorage.setItem("userId", user.id);
  ensureTasks(user).then(showApp);
}

function logout() {
  showLogin();
  fillUsers();
}

/* ---------- регистрация ---------- */

function register() {
  var name = regName.value.trim();
  var email = regEmail.value.trim().toLowerCase();
  var pass = regPass.value;
  var pass2 = regPass2.value;

  if (!name) return (regError.textContent = "Введите имя пользователя");
  if (!email) return (regError.textContent = "Введите email");
  if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(email))
    return (regError.textContent = "Неверный формат email. Пример: name@mail.com");
  if (pass.length < 4) return (regError.textContent = "Пароль минимум 4 символа");
  if (pass !== pass2) return (regError.textContent = "Пароли не совпадают");

  var nameTaken = usersList.some(function(u) {
    return (u.name || "").toLowerCase() === name.toLowerCase();
  });
  if (nameTaken) return (regError.textContent = "Такое имя уже занято");

  var emailTaken = usersList.some(function(u) {
    return (u.email || "").toLowerCase() === email;
  });
  if (emailTaken) return (regError.textContent = "Такой email уже зарегистрирован");

  regError.textContent = "";

  fetch(API_USERS, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: name, email: email, password: pass, avatar: fallbackAvatar(name) })
  })
    .then(function(res) {
      if (!res.ok) throw new Error("сервер вернул ошибку " + res.status);
      return res.json();
    })
    .then(function(user) {
      usersList.push(user);
      fillUsers(user.id);
      enter(user); // сразу входим и создаём стартовые задачи
    })
    .catch(function(err) {
      var reason = err.message === "Failed to fetch" ? "нет связи с сервером" : err.message;
      regError.textContent = "Не удалось создать пользователя: " + reason;
    });
}

/* ---------- стартовые задачи ---------- */

// Если у пользователя ещё нет задач — создаём набор по умолчанию (один раз).
// Флаг "seeded_" ставим только если сервер принял все задачи.
function ensureTasks(user) {
  var flag = "seeded_" + user.id;
  var hasTasks = todos.some(function(t) { return String(t.userId) === String(user.id); });
  if (localStorage.getItem(flag) || hasTasks) {
    localStorage.setItem(flag, "1");
    return Promise.resolve();
  }

  var allOk = true;

  return Promise.all(SEED_TASKS.map(function(seed, i) {
    var body = {
      title: seed.title,
      completed: false,
      category: seed.category,
      priority: seed.priority,
      userId: user.id
    };
    return fetch(API_TODOS, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body)
    })
      .then(function(res) {
        if (!res.ok) throw new Error("Ошибка API " + res.status);
        return res.json();
      })
      .catch(function(err) {
        // API недоступен — создаём локально
        console.log("Стартовая задача не сохранена на сервере:", err);
        allOk = false;
        body.id = String(Date.now() + i);
        body.createdAt = new Date().toISOString();
        return body;
      });
  })).then(function(created) {
    created.forEach(function(t) { todos.push(t); });
    if (allOk) localStorage.setItem(flag, "1");
    save();
  });
}

/* ---------- загрузка данных ---------- */

function loadUsers() {
  return fetch(API_USERS)
    .then(function(res) {
      if (!res.ok) throw new Error("Ошибка загрузки юзеров");
      return res.json();
    })
    .then(function(data) {
      usersList = data;
      fillUsers();
    })
    .catch(function(err) {
      loginError.textContent = "Не удалось загрузить пользователей";
      console.log("Не удалось загрузить пользователей:", err);
    });
}

function loadTodos() {
  if (statusEl) statusEl.textContent = "Загрузка...";
  return fetch(API_TODOS)
    .then(function(res) {
      if (!res.ok) throw new Error("Ошибка API");
      return res.json();
    })
    .then(function(data) {
      todos = data;
      save();
      if (statusEl) statusEl.textContent = "";
    })
    .catch(function() {
      if (statusEl) statusEl.textContent = "API недоступен — локальные данные";
      todos = getSaved() || [];
    });
}

// если уже входили в этой вкладке — не просим пароль заново при обновлении
function restoreSession() {
  var savedId = sessionStorage.getItem("userId");
  var saved = usersList.find(function(u) { return String(u.id) === String(savedId); });
  if (saved) enter(saved);
}

/* ---------- задачи текущего пользователя ---------- */

function myTodos() {
  if (!currentUser) return [];
  return todos.filter(function(t) {
    return String(t.userId) === String(currentUser.id);
  });
}

function searchTasks(query) {
  searchQuery = query.trim().toLowerCase();
  render();
}

function sortTasks(order) {
  sortOrder = order;
  render();
}

function setFilter(category) {
  currentCategory = category;
  document.querySelectorAll(".tabs button").forEach(function(btn) {
    btn.classList.remove("active");
  });
  if (typeof event !== "undefined" && event && event.target) {
    event.target.classList.add("active");
  }
  render();
}

function getVisible() {
  var result = myTodos().filter(function(t) {
    return t.title.toLowerCase().includes(searchQuery) &&
      (currentCategory === "all" || t.category === currentCategory);
  });

  result.sort(function(a, b) {
    if (sortOrder === "alpha") return a.title.localeCompare(b.title);
    if (sortOrder === "active") return a.completed - b.completed || b.id - a.id;
    return b.id - a.id;
  });
  return result;
}

function render() {
  if (!list) return;
  list.innerHTML = "";

  getVisible().forEach(function(todo) {
    var li = document.createElement("li");
    li.className = "card " + (todo.completed ? "done " : "") + (todo.priority || "normal");

    var check = document.createElement("input");
    check.type = "checkbox";
    check.checked = todo.completed;
    check.onchange = function() { toggleTodo(todo); };

    var content = document.createElement("div");
    content.className = "content";

    var text = document.createElement("span");
    text.textContent = todo.title;
    text.className = "title";

    var meta = document.createElement("div");
    meta.className = "meta";

    if (todo.category) {
      var cat = document.createElement("span");
      cat.className = "category-tag";
      cat.textContent = todo.category;
      meta.appendChild(cat);
    }

    if (todo.createdAt) {
      var date = document.createElement("span");
      date.textContent = new Date(todo.createdAt).toLocaleDateString();
      date.className = "date-text";
      meta.appendChild(date);
    }

    content.append(text, meta);

    var del = document.createElement("button");
    del.className = "del";
    del.textContent = "×";
    del.onclick = function() { deleteTodo(todo); };

    li.append(check, content, del);
    list.appendChild(li);
  });

  if (counter) {
    counter.textContent = "Осталось: " +
      myTodos().filter(function(t) { return !t.completed; }).length;
  }
}

function countChars() {
  if (charCount && input) charCount.textContent = input.value.length + "/" + MAX;
}

function validateInput() {
  var title = input.value.trim();
  if (!title) return "Введите текст задачи";
  if (title.length > MAX) return "Максимум " + MAX + " символов";
  if (myTodos().some(function(t) { return t.title.toLowerCase() === title.toLowerCase(); }))
    return "Такая задача уже есть";
  return "";
}

function addTodo() {
  if (!currentUser) return;
  var error = validateInput();
  if (errorEl) errorEl.textContent = error;
  if (error) return;

  var title = input.value.trim();
  var categoryEl = document.getElementById("category");
  var priorityEl = document.getElementById("priority");

  fetch(API_TODOS, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      title: title,
      completed: false,
      category: categoryEl ? categoryEl.value : "Работа",
      priority: priorityEl ? priorityEl.value : "normal",
      userId: currentUser.id
    })
  })
    .then(function(res) {
      if (!res.ok) throw new Error("API " + res.status);
      return res.json();
    })
    .then(function(todo) {
      if (String(todo.userId) !== String(currentUser.id)) {
        throw new Error("сервер не сохранил userId");
      }
      todos.push(todo);
      save();
      render();
      input.value = "";
      countChars();
    })
    .catch(function(err) {
      if (errorEl) errorEl.textContent = "Задача не сохранена: " + err.message;
    });
}

// mockapi не пропускает PATCH из браузера (CORS), поэтому используем PUT
function sendUpdate(todo) {
  fetch(API_TODOS + "/" + todo.id, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(todo)
  })
    .then(function(res) {
      if (!res.ok) console.log("PUT не удался:", res.status);
    })
    .catch(function(e) { console.log("PUT ошибка:", e); });
}

function sendDelete(todo) {
  fetch(API_TODOS + "/" + todo.id, { method: "DELETE" })
    .then(function(res) {
      if (!res.ok) console.log("DELETE не удался:", res.status);
    })
    .catch(function(e) { console.log("DELETE ошибка:", e); });
}

function toggleTodo(todo) {
  todo.completed = !todo.completed;
  save();
  render();
  sendUpdate(todo);
}

function deleteTodo(todo) {
  todos = todos.filter(function(t) { return t.id !== todo.id; });
  save();
  render();
  sendDelete(todo);
}

function markAllDone() {
  var mine = myTodos();
  var allDone = mine.every(function(t) { return t.completed; });
  mine.forEach(function(t) {
    t.completed = !allDone;
    sendUpdate(t);
  });
  save();
  render();
}

function clearCompleted() {
  var done = myTodos().filter(function(t) { return t.completed; });
  done.forEach(sendDelete);
  todos = todos.filter(function(t) { return done.indexOf(t) === -1; });
  save();
  render();
}

/* ---------- события ---------- */

document.getElementById("addBtn").onclick = addTodo;

// глазок: показать / скрыть пароль
document.querySelectorAll(".eye").forEach(function(btn) {
  btn.innerHTML = EYE_SHOW;
  btn.onclick = function() {
    var field = document.getElementById(btn.dataset.target);
    var show = field.type === "password";
    field.type = show ? "text" : "password";
    btn.innerHTML = show ? EYE_HIDE : EYE_SHOW;
    btn.title = show ? "Скрыть пароль" : "Показать пароль";
  };
});

// вход
var loginBtn = document.getElementById("loginBtn");
if (loginBtn) loginBtn.onclick = login;
if (loginPass) loginPass.onkeydown = function(e) {
  if (e.key === "Enter") login();
};
if (loginUser) loginUser.onchange = function() {
  loginError.textContent = "";
  loginPass.value = "";
  updateLoginAvatar();
};
// смена режима: имя <-> email, выбранный пользователь остаётся тем же
if (loginMode) loginMode.onchange = function() {
  var current = loginUser.value;
  fillUsers(current);
  loginError.textContent = "";
};

// регистрация
document.getElementById("toRegister").onclick = function(e) {
  e.preventDefault();
  showRegister();
};
document.getElementById("toLogin").onclick = function(e) {
  e.preventDefault();
  showLogin();
  fillUsers();
};
document.getElementById("regBtn").onclick = register;
[regName, regEmail, regPass, regPass2].forEach(function(el) {
  el.onkeydown = function(e) {
    if (e.key === "Enter") register();
  };
  el.oninput = function() {
    regError.textContent = "";
    // аватарка в регистрации меняется вместе с именем
    if (el === regName) setAvatar(regAvatar, { name: regName.value.trim() || "new user" });
  };
});

var logoutBtn = document.getElementById("logoutBtn");
if (logoutBtn) logoutBtn.onclick = logout;

var markAllBtn = document.getElementById("markAllBtn");
if (markAllBtn) markAllBtn.onclick = markAllDone;

var clearBtn = document.getElementById("clearBtn");
if (clearBtn) clearBtn.onclick = clearCompleted;

if (input) {
  input.onkeydown = function(e) {
    if (e.key === "Enter") addTodo();
  };
  input.oninput = function() {
    if (errorEl) errorEl.textContent = "";
    countChars();
  };
}

var searchInput = document.getElementById("search");
if (searchInput) searchInput.oninput = function(e) {
  searchTasks(e.target.value);
};

var sortSelect = document.getElementById("sort");
if (sortSelect) sortSelect.onchange = function(e) {
  sortTasks(e.target.value);
};

showLogin();
// сначала грузим пользователей и задачи, потом восстанавливаем сессию
Promise.all([loadUsers(), loadTodos()]).then(restoreSession);
