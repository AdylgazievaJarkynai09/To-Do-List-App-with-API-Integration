var API_TODOS = "https://6b12ca4f346a7b14ea756203.mockapi.io/api1/todos";
var API_USERS = "https://6b12ca4f346a7b14ea756203.mockapi.io/api1/users";
var MAX = 100;

var todos = [], usersList = [], searchQuery = "", sortOrder = "date", currentCategory = "all";
var list = document.getElementById("list"), input = document.getElementById("input");
var counter = document.getElementById("counter"), statusEl = document.getElementById("status");
var errorEl = document.getElementById("error"), charCount = document.getElementById("charCount");

function save() {
  localStorage.setItem("todos", JSON.stringify(todos));
}

function getSaved() {
  var data = localStorage.getItem("todos");
  return data ? JSON.parse(data) : null;
}

function loadUsers() {
  fetch(API_USERS)
    .then(function(res) {
      if (!res.ok) throw new Error("Ошибка загрузки юзеров");
      return res.json();
    })
    .then(function(data) {
      usersList = data;
      var select = document.getElementById("userSelect");
      if (!select) return;
      select.innerHTML = "";
      usersList.forEach(function(user) {
        var option = document.createElement("option");
        option.value = user.id;
        option.textContent = user.name;
        select.appendChild(option);
      });
    })
    .catch(function(err) {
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
  var result = todos.filter(function(t) {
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

    if (todo.userId) {
      var user = usersList.find(function(u) {
        return String(u.id) === String(todo.userId);
      });
      if (user) {
        var userSpan = document.createElement("span");
        userSpan.className = "user-tag";

        var img = document.createElement("img");
        img.src = user.avatar;
        img.className = "avatar";

        var name = document.createElement("span");
        name.textContent = user.name;
        userSpan.append(img, name);
        meta.appendChild(userSpan);
      }
    }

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
      todos.filter(function(t) { return !t.completed; }).length;
  }
}

function countChars() {
  if (charCount && input) charCount.textContent = input.value.length + "/" + MAX;
}

function validateInput() {
  var title = input.value.trim();
  if (!title) return "Введите текст задачи";
  if (title.length > MAX) return "Максимум " + MAX + " символов";
  if (todos.some(function(t) { return t.title.toLowerCase() === title.toLowerCase(); }))
    return "Такая задача уже есть";
  return "";
}

function addTodo() {
  var error = validateInput();
  if (errorEl) errorEl.textContent = error;
  if (error) return;

  var title = input.value.trim();
  var categoryEl = document.getElementById("category");
  var priorityEl = document.getElementById("priority");
  var userEl = document.getElementById("userSelect");

  fetch(API_TODOS, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      title: title,
      completed: false,
      category: categoryEl ? categoryEl.value : "Работа",
      priority: priorityEl ? priorityEl.value : "normal",
      userId: userEl ? userEl.value : "1"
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
  var allDone = todos.every(function(t) { return t.completed; });
  todos.forEach(function(t) {
    t.completed = !allDone;
    sendPatch(t);
  });
  save();
  render();
}

function clearCompleted() {
  todos.filter(function(t) { return t.completed; }).forEach(sendDelete);
  todos = todos.filter(function(t) { return !t.completed; });
  save();
  render();
}

document.getElementById("addBtn").onclick = addTodo;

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

loadUsers();
loadTodos();
