var STORAGE_KEY = "course-assignment-manager-edge-v1";

var form = document.getElementById("assignmentForm");
var courseNameInput = document.getElementById("courseName");
var assignmentTitleInput = document.getElementById("assignmentTitle");
var deadlineInput = document.getElementById("deadline");
var priorityInput = document.getElementById("priority");
var formError = document.getElementById("formError");
var courseFilter = document.getElementById("courseFilter");
var statusFilter = document.getElementById("statusFilter");
var sortMode = document.getElementById("sortMode");
var clearFiltersButton = document.getElementById("clearFilters");
var assignmentList = document.getElementById("assignmentList");
var emptyState = document.getElementById("emptyState");
var totalCount = document.getElementById("totalCount");
var visibleCount = document.getElementById("visibleCount");

var assignments = loadAssignments();

function loadAssignments() {
  try {
    var rawValue = localStorage.getItem(STORAGE_KEY);
    var parsedValue = rawValue ? JSON.parse(rawValue) : [];
    return Array.isArray(parsedValue) ? parsedValue : [];
  } catch (error) {
    return [];
  }
}

function saveAssignments() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(assignments));
    return true;
  } catch (error) {
    formError.textContent = "保存失败：浏览器本地存储不可用或空间不足。";
    return false;
  }
}

function createId() {
  return "a-" + Date.now() + "-" + Math.floor(Math.random() * 100000);
}

function createAssignment(courseName, title, deadline, priority) {
  return {
    id: createId(),
    courseName: courseName,
    title: title,
    deadline: deadline,
    priority: priority,
    done: false,
    createdAt: new Date().toISOString()
  };
}

function validateForm() {
  if (!courseNameInput.value.trim() || !assignmentTitleInput.value.trim() || !deadlineInput.value) {
    return "请完整填写课程名称、作业标题和截止日期。";
  }

  return "";
}

function getFilteredAssignments() {
  var courseValue = courseFilter.value;
  var statusValue = statusFilter.value;
  var result = assignments.filter(function (assignment) {
    return courseValue === "all" || assignment.courseName === courseValue;
  });

  result = result.filter(function (assignment) {
    if (statusValue === "done") {
      return assignment.done;
    }

    if (statusValue === "todo") {
      return !assignment.done;
    }

    return true;
  });

  return result.sort(sortAssignments);
}

function sortAssignments(a, b) {
  if (sortMode.value === "deadlineDesc") {
    return new Date(b.deadline) - new Date(a.deadline);
  }

  if (sortMode.value === "createdDesc") {
    return new Date(b.createdAt) - new Date(a.createdAt);
  }

  return new Date(a.deadline) - new Date(b.deadline);
}

function getDeadlineState(deadline, done) {
  if (done) {
    return { className: "done", text: "已完成" };
  }

  var today = new Date();
  today.setHours(0, 0, 0, 0);
  var deadlineDate = new Date(deadline + "T00:00:00");
  var daysLeft = Math.ceil((deadlineDate - today) / 86400000);

  if (daysLeft < 0) {
    return { className: "danger", text: "已逾期 " + Math.abs(daysLeft) + " 天" };
  }

  if (daysLeft <= 3) {
    return {
      className: "warning",
      text: daysLeft === 0 ? "今天截止" : daysLeft + " 天后截止"
    };
  }

  return { className: "", text: daysLeft + " 天后截止" };
}

function formatDate(dateString) {
  var date = new Date(dateString + "T00:00:00");
  return date.toLocaleDateString("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  });
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function renderCourseOptions() {
  var selectedValue = courseFilter.value;
  var seen = {};
  var courseNames = [];

  assignments.forEach(function (assignment) {
    if (!seen[assignment.courseName]) {
      seen[assignment.courseName] = true;
      courseNames.push(assignment.courseName);
    }
  });

  courseNames.sort();
  courseFilter.innerHTML = '<option value="all">全部课程</option>';

  courseNames.forEach(function (courseName) {
    var option = document.createElement("option");
    option.value = courseName;
    option.textContent = courseName;
    courseFilter.appendChild(option);
  });

  courseFilter.value = courseNames.indexOf(selectedValue) >= 0 ? selectedValue : "all";
}

function renderAssignments() {
  renderCourseOptions();

  var visibleAssignments = getFilteredAssignments();
  assignmentList.innerHTML = "";
  totalCount.textContent = String(assignments.length);
  visibleCount.textContent = "当前显示 " + visibleAssignments.length + " 项";
  emptyState.hidden = visibleAssignments.length > 0;

  visibleAssignments.forEach(function (assignment) {
    var deadlineState = getDeadlineState(assignment.deadline, assignment.done);
    var item = document.createElement("article");
    var itemClass = "assignment-item";

    if (assignment.done) {
      itemClass += " done";
    }

    if (deadlineState.className === "danger") {
      itemClass += " overdue";
    }

    if (deadlineState.className === "warning") {
      itemClass += " soon";
    }

    item.className = itemClass;
    item.innerHTML =
      '<input type="checkbox" ' +
      (assignment.done ? "checked" : "") +
      ' aria-label="切换完成状态" data-action="toggle" data-id="' +
      assignment.id +
      '" />' +
      '<div class="assignment-main">' +
      "<h3>" +
      escapeHtml(assignment.title) +
      "</h3>" +
      "<p>" +
      escapeHtml(assignment.courseName) +
      " · 截止日期：" +
      formatDate(assignment.deadline) +
      "</p>" +
      '<div class="meta-row">' +
      '<span class="badge ' +
      (assignment.priority === "high" ? "high" : "") +
      '">' +
      (assignment.priority === "high" ? "重要" : "普通") +
      "</span>" +
      '<span class="badge ' +
      (assignment.done ? "done" : deadlineState.className) +
      '">' +
      deadlineState.text +
      "</span>" +
      "</div>" +
      "</div>" +
      '<div class="item-actions">' +
      '<button class="delete-button" type="button" data-action="delete" data-id="' +
      assignment.id +
      '">删除</button>' +
      "</div>";

    assignmentList.appendChild(item);
  });
}

form.addEventListener("submit", function (event) {
  event.preventDefault();
  formError.textContent = "";

  var errorMessage = validateForm();
  if (errorMessage) {
    formError.textContent = errorMessage;
    return;
  }

  assignments.push(
    createAssignment(
      courseNameInput.value.trim(),
      assignmentTitleInput.value.trim(),
      deadlineInput.value,
      priorityInput.value
    )
  );

  if (saveAssignments()) {
    form.reset();
    priorityInput.value = "normal";
    renderAssignments();
  }
});

assignmentList.addEventListener("click", function (event) {
  var target = event.target;
  var id = target.getAttribute("data-id");
  var action = target.getAttribute("data-action");

  if (!id || !action) {
    return;
  }

  if (action === "delete") {
    assignments = assignments.filter(function (assignment) {
      return assignment.id !== id;
    });
  }

  if (action === "toggle") {
    assignments = assignments.map(function (assignment) {
      if (assignment.id === id) {
        assignment.done = !assignment.done;
      }

      return assignment;
    });
  }

  if (saveAssignments()) {
    renderAssignments();
  }
});

courseFilter.addEventListener("change", renderAssignments);
statusFilter.addEventListener("change", renderAssignments);
sortMode.addEventListener("change", renderAssignments);

clearFiltersButton.addEventListener("click", function () {
  courseFilter.value = "all";
  statusFilter.value = "all";
  sortMode.value = "deadlineAsc";
  renderAssignments();
});

renderAssignments();
