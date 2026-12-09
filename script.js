var API_TODOS = "https://6b12ca4f346a7b14ea756203.mockapi.io/api1/todos";
var API_USERS = "https://6b12ca4f346a7b14ea756203.mockapi.io/api1/users";
var MAX = 100;
var DEFAULT_PASSWORD = "1234"; // пароль, если у пользователя в API нет поля password

var todos = [], usersList = [], searchQuery = "", sortOrder = "date", currentCategory = "all";
var currentUser = null;

var list = document.getElementById("list"), input = document.getElementById("input");
var counter = document.getElementById("counter"), statusEl = document.getElementById("status");
var errorEl = document.getElementById("error"), charCount = document.getElementById("charCount");

var loginBox = document.getElementById("login");
var appBox = document.getElementById("app");
var loginUser = document.getElementById("loginUser");
var loginPass = document.getElementById("loginPass");
var loginError = document.getElementById("loginError");
var currentUserEl = document.getElementById("currentUser");

function save() {
  localStorage.setItem("todos", JSON.stringify(todos));
}

function getSaved() {
  var data = localStorage.getItem("todos");
  return data ? JSON.parse(data) : null;
}

/* ---------- авторизация ---------- */

function showLogin() {
  currentUser = null;
  sessionStorage.removeItem("userId");
  if (appBox) appBox.style.display = "none";
  if (loginBox) loginBox.style.display = "";
  if (loginPass) loginPass.value = "";
  if (loginError) loginError.textContent = "";
}

function showApp() {
  if (loginBox) loginBox.style.display = "none";
  if (appBox) appBox.style.display = "";
  if (currentUserEl) currentUserEl.textContent = currentUser.name;
  searchQuery = "";
  var s = document.getElementById("search");
  if (s) s.value = "";
  render();
}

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
  currentUser = user;
  sessionStorage.setItem("userId", user.id);
  showApp();
}

function logout() {
  showLogin();
}

/* ---------- загрузка данных ---------- */

function loadUsers() {
  fetch(API_USERS)
    .then(function(res) {
      if (!res.ok) throw new Error("Ошибка загрузки юзеров");
      return res.json();
    })
    .then(function(data) {
      usersList = data;
      loginUser.innerHTML = "";
      usersList.forEach(function(user) {
        var option = document.createElement("option");
        option.value = user.id;
        option.textContent = user.name;
        loginUser.appendChild(option);
      });

      // если уже входили в этой вкладке — не просим пароль заново при обновлении
      var savedId = sessionStorage.getItem("userId");
      var saved = usersList.find(function(u) { return String(u.id) === String(savedId); });
      if (saved) {
        currentUser = saved;
        showApp();
      }
    })
    .catch(function(err) {
      loginError.textContent = "Не удалось загрузить пользователей";
      console.log("Не удалось загрузить пользователей:", err);
    });
}

function loadTodos() {
  if (statusEl) statusEl.textContent = "Загрузка...";
  fetch(API_TODOS)
    .then(function(res) {
      if (!res.ok) throw new Error("Ошибка API");
      return res.json();
    })
    .then(function(data) {
      todos = data;
      save();
      render();
      if (statusEl) statusEl.textContent = "";
    })
    .catch(function() {
      if (statusEl) statusEl.textContent = "API недоступен — локальные данные";
      todos = getSaved() || [];
      render();
    });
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
  event.target.classList.add("active");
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
    .then(function(res) { return res.json(); })
    .then(function(todo) {
      todos.push(todo);
      save();
      render();
      input.value = "";
      countChars();
    })
    .catch(function() {
      if (errorEl) errorEl.textContent = "Ошибка сети. Задача не сохранена.";
    });
}

function sendPatch(todo) {
  fetch(API_TODOS + "/" + todo.id, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ completed: todo.completed })
  }).catch(function() {});
}

function sendDelete(todo) {
  fetch(API_TODOS + "/" + todo.id, { method: "DELETE" }).catch(function() {});
}

function toggleTodo(todo) {
  todo.completed = !todo.completed;
  save();
  render();
  sendPatch(todo);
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
    sendPatch(t);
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

var loginBtn = document.getElementById("loginBtn");
if (loginBtn) loginBtn.onclick = login;
if (loginPass) loginPass.onkeydown = function(e) {
  if (e.key === "Enter") login();
};
if (loginUser) loginUser.onchange = function() {
  loginError.textContent = "";
  loginPass.value = "";
};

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
loadUsers();
loadTodos();




