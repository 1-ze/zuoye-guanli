const STORAGE_KEY = "course-assignment-manager-v1";

const form = document.querySelector("#assignmentForm");
const courseNameInput = document.querySelector("#courseName");
const assignmentTitleInput = document.querySelector("#assignmentTitle");
const deadlineInput = document.querySelector("#deadline");
const priorityInput = document.querySelector("#priority");
const formError = document.querySelector("#formError");
const courseFilter = document.querySelector("#courseFilter");
const statusFilter = document.querySelector("#statusFilter");
const sortMode = document.querySelector("#sortMode");
const clearFiltersButton = document.querySelector("#clearFilters");
const assignmentList = document.querySelector("#assignmentList");
const emptyState = document.querySelector("#emptyState");
const totalCount = document.querySelector("#totalCount");
const visibleCount = document.querySelector("#visibleCount");

let assignments = loadAssignments();

function loadAssignments() {
  try {
    const rawValue = localStorage.getItem(STORAGE_KEY);
    const parsedValue = rawValue ? JSON.parse(rawValue) : [];
    return Array.isArray(parsedValue) ? parsedValue : [];
  } catch (error) {
    console.warn("作业数据读取失败，已使用空列表。", error);
    return [];
  }
}

function saveAssignments() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(assignments));
    return true;
  } catch (error) {
    formError.textContent = "保存失败：浏览器本地存储不可用或空间不足。";
    console.error("保存作业数据失败。", error);
    return false;
  }
}

function createAssignment(courseName, title, deadline, priority) {
  return {
    id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
    courseName,
    title,
    deadline,
    priority,
    done: false,
    createdAt: new Date().toISOString()
  };
}

function validateForm() {
  const courseName = courseNameInput.value.trim();
  const title = assignmentTitleInput.value.trim();
  const deadline = deadlineInput.value;

  if (!courseName || !title || !deadline) {
    return "请完整填写课程名称、作业标题和截止日期。";
  }

  return "";
}

function getFilteredAssignments() {
  const courseValue = courseFilter.value;
  const statusValue = statusFilter.value;

  return assignments
    .filter((assignment) => courseValue === "all" || assignment.courseName === courseValue)
    .filter((assignment) => {
      if (statusValue === "done") {
        return assignment.done;
      }
      if (statusValue === "todo") {
        return !assignment.done;
      }
      return true;
    })
    .sort(sortAssignments);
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

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const deadlineDate = new Date(`${deadline}T00:00:00`);
  const daysLeft = Math.ceil((deadlineDate - today) / 86400000);

  if (daysLeft < 0) {
    return { className: "danger", text: `已逾期 ${Math.abs(daysLeft)} 天` };
  }

  if (daysLeft <= 3) {
    return { className: "warning", text: daysLeft === 0 ? "今天截止" : `${daysLeft} 天后截止` };
  }

  return { className: "", text: `${daysLeft} 天后截止` };
}

function formatDate(dateString) {
  const date = new Date(`${dateString}T00:00:00`);
  return date.toLocaleDateString("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  });
}

function renderCourseOptions() {
  const selectedValue = courseFilter.value;
  const courseNames = [...new Set(assignments.map((assignment) => assignment.courseName))].sort();

  courseFilter.innerHTML = '<option value="all">全部课程</option>';
  courseNames.forEach((courseName) => {
    const option = document.createElement("option");
    option.value = courseName;
    option.textContent = courseName;
    courseFilter.appendChild(option);
  });

  courseFilter.value = courseNames.includes(selectedValue) ? selectedValue : "all";
}

function renderAssignments() {
  renderCourseOptions();

  const visibleAssignments = getFilteredAssignments();
  assignmentList.innerHTML = "";
  totalCount.textContent = String(assignments.length);
  visibleCount.textContent = `当前显示 ${visibleAssignments.length} 项`;
  emptyState.hidden = visibleAssignments.length > 0;

  visibleAssignments.forEach((assignment) => {
    const deadlineState = getDeadlineState(assignment.deadline, assignment.done);
    const item = document.createElement("article");
    item.className = `assignment-item ${assignment.done ? "done" : ""} ${deadlineState.className === "danger" ? "overdue" : ""} ${deadlineState.className === "warning" ? "soon" : ""}`;

    item.innerHTML = `
      <input type="checkbox" ${assignment.done ? "checked" : ""} aria-label="切换完成状态" data-action="toggle" data-id="${assignment.id}" />
      <div class="assignment-main">
        <h3>${escapeHtml(assignment.title)}</h3>
        <p>${escapeHtml(assignment.courseName)} · 截止日期：${formatDate(assignment.deadline)}</p>
        <div class="meta-row">
          <span class="badge ${assignment.priority === "high" ? "high" : ""}">${assignment.priority === "high" ? "重要" : "普通"}</span>
          <span class="badge ${assignment.done ? "done" : deadlineState.className}">${deadlineState.text}</span>
        </div>
      </div>
      <div class="item-actions">
        <button class="delete-button" type="button" data-action="delete" data-id="${assignment.id}">删除</button>
      </div>
    `;

    assignmentList.appendChild(item);
  });
}

function escapeHtml(value) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  formError.textContent = "";

  const errorMessage = validateForm();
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

assignmentList.addEventListener("click", (event) => {
  const target = event.target;
  if (!(target instanceof HTMLElement)) {
    return;
  }

  const id = target.dataset.id;
  const action = target.dataset.action;

  if (!id || !action) {
    return;
  }

  if (action === "delete") {
    assignments = assignments.filter((assignment) => assignment.id !== id);
  }

  if (action === "toggle") {
    assignments = assignments.map((assignment) =>
      assignment.id === id ? { ...assignment, done: !assignment.done } : assignment
    );
  }

  if (saveAssignments()) {
    renderAssignments();
  }
});

courseFilter.addEventListener("change", renderAssignments);
statusFilter.addEventListener("change", renderAssignments);
sortMode.addEventListener("change", renderAssignments);

clearFiltersButton.addEventListener("click", () => {
  courseFilter.value = "all";
  statusFilter.value = "all";
  sortMode.value = "deadlineAsc";
  renderAssignments();
});

renderAssignments();
