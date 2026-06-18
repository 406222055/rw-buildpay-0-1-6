const state = {
  data: null,
  selectedProjectId: "",
  selectedUserId: "u-contractor",
  currentPage: "projects"
};

const PAGE_TITLES = {
  projects: {
    title: "工程项目进度与验收结算平台",
    desc: "最小闭环：施工进度上报、完工验收、结算申请、财务确认。"
  },
  register: {
    title: "施工单位注册",
    desc: "填写企业信息提交注册申请，由管理员审核后激活账号。"
  },
  approval: {
    title: "注册审批管理",
    desc: "审核施工单位注册申请，通过或拒绝均需记录。"
  }
};

const els = {
  pageTitle: document.querySelector("#pageTitle"),
  pageDesc: document.querySelector("#pageDesc"),
  stats: document.querySelector("#stats"),
  roleSelect: document.querySelector("#roleSelect"),
  projectList: document.querySelector("#projectList"),
  projectSummary: document.querySelector("#projectSummary"),
  flow: document.querySelector("#flow"),
  updatedAt: document.querySelector("#updatedAt"),
  timeline: document.querySelector("#timeline"),
  toast: document.querySelector("#toast"),
  reloadBtn: document.querySelector("#reloadBtn"),
  progressForm: document.querySelector("#progressForm"),
  acceptanceForm: document.querySelector("#acceptanceForm"),
  reviewForm: document.querySelector("#reviewForm"),
  settlementForm: document.querySelector("#settlementForm"),
  payForm: document.querySelector("#payForm"),
  pages: {
    projects: document.querySelector("#page-projects"),
    register: document.querySelector("#page-register"),
    approval: document.querySelector("#page-approval")
  },
  navBtns: document.querySelectorAll(".nav-btn"),
  registerForm: document.querySelector("#registerForm"),
  myRegistrationList: document.querySelector("#myRegistrationList"),
  approvalStats: document.querySelector("#approvalStats"),
  pendingApprovalList: document.querySelector("#pendingApprovalList"),
  approvalHistoryList: document.querySelector("#approvalHistoryList")
};

function money(value) {
  return new Intl.NumberFormat("zh-CN", {
    style: "currency",
    currency: "CNY",
    maximumFractionDigits: 0
  }).format(value);
}

function dateTime(value) {
  if (!value) return "-";
  return new Intl.DateTimeFormat("zh-CN", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit"
  }).format(new Date(value));
}

function showToast(message, type = "info") {
  els.toast.textContent = message;
  els.toast.style.background = type === "error" ? "#9a3412" : "#111827";
  els.toast.classList.add("show");
  window.clearTimeout(showToast.timer);
  showToast.timer = window.setTimeout(() => els.toast.classList.remove("show"), 2800);
}

function currentProject() {
  return state.data?.projects.find(project => project.id === state.selectedProjectId) || state.data?.projects[0];
}

function currentUser() {
  return state.data?.users.find(user => user.id === state.selectedUserId) || state.data?.users[0];
}

function isAdmin() {
  return currentUser()?.role === "admin";
}

function isContractorActive() {
  const user = currentUser();
  if (!user) return false;
  if (user.role !== "contractor") return true;
  return user.status === "active";
}

async function request(path, options = {}) {
  const response = await fetch(path, {
    headers: { "Content-Type": "application/json" },
    ...options
  });
  const payload = await response.json();
  if (!response.ok) {
    throw new Error(payload.error || "请求失败");
  }
  return payload;
}

async function loadData(keepSelection = true) {
  state.data = await request("/api/overview");
  if (!keepSelection || !state.data.projects.some(project => project.id === state.selectedProjectId)) {
    state.selectedProjectId = state.data.projects[0]?.id || "";
  }
  if (!state.data.users.some(user => user.id === state.selectedUserId)) {
    state.selectedUserId = state.data.users[0]?.id || "";
  }
  render();
}

function badgeClass(status) {
  if (["accepted", "settled"].includes(status)) return "green";
  if (["acceptance_requested", "settlement_requested", "ready_acceptance"].includes(status)) return "amber";
  if (["rectifying"].includes(status)) return "red";
  return "";
}

function regBadgeClass(status) {
  if (status === "approved") return "green";
  if (status === "pending") return "amber";
  if (status === "rejected") return "red";
  return "";
}

function switchPage(pageName) {
  if (!PAGE_TITLES[pageName]) return;
  if (pageName === "approval" && !isAdmin()) {
    showToast("仅管理员可访问审批页面", "error");
    return;
  }
  state.currentPage = pageName;
  els.pageTitle.textContent = PAGE_TITLES[pageName].title;
  els.pageDesc.textContent = PAGE_TITLES[pageName].desc;
  Object.entries(els.pages).forEach(([key, el]) => {
    if (el) el.classList.toggle("active", key === pageName);
  });
  els.navBtns.forEach(btn => {
    btn.classList.toggle("active", btn.dataset.page === pageName);
  });
  render();
}

function renderStats() {
  if (!els.stats) return;
  const { stats } = state.data;
  els.stats.innerHTML = [
    ["项目数", stats.projectCount],
    ["合同总额", money(stats.totalContract)],
    ["已付金额", money(stats.totalPaid)],
    ["待验收", stats.pendingAcceptance],
    ["待结算", stats.pendingSettlement]
  ]
    .map(([label, value]) => `<div class="stat"><span>${label}</span><strong>${value}</strong></div>`)
    .join("");
}

function renderUsers() {
  els.roleSelect.innerHTML = state.data.users
    .map(user => {
      const statusText = user.status === "active" ? "已激活" : user.status === "pending" ? "待审批" : "未激活";
      const statusClass = user.status || "inactive";
      return `<option value="${user.id}">${user.name}｜${user.title}<span class="user-status ${statusClass}">${statusText}</span></option>`;
    })
    .join("");
  els.roleSelect.value = state.selectedUserId;

  document.querySelectorAll(".admin-only").forEach(el => {
    el.classList.toggle("visible", isAdmin());
  });
}

function renderProjectList() {
  if (!els.projectList) return;
  els.projectList.innerHTML = state.data.projects
    .map(project => {
      const active = project.id === state.selectedProjectId ? " active" : "";
      return `
        <button class="project-card${active}" type="button" data-project-id="${project.id}">
          <strong>${project.name}</strong>
          <div class="project-meta">
            <span>${project.code} · ${project.owner}</span>
            <span class="badge ${badgeClass(project.status)}">${project.statusText}</span>
            <span>${project.stage} · ${project.progress}%</span>
          </div>
        </button>
      `;
    })
    .join("");
}

function renderSummary(project) {
  if (!els.projectSummary || !project) return;
  els.projectSummary.innerHTML = `
    <div class="summary-grid">
      <div class="summary-main">
        <h2>${project.name}</h2>
        <p>${project.code} · ${project.contractor} · ${project.supervisor}</p>
        <div class="progress-bar"><div class="progress-fill" style="width:${project.progress}%"></div></div>
      </div>
      <div class="mini"><span>合同金额</span><strong>${money(project.contractAmount)}</strong></div>
      <div class="mini"><span>已支付</span><strong>${money(project.paidAmount)}</strong></div>
      <div class="mini"><span>截止日期</span><strong>${project.deadline}</strong></div>
    </div>
  `;
  els.updatedAt.textContent = `更新于 ${dateTime(project.updatedAt)}`;
}

function renderFlow(project) {
  if (!els.flow || !project) return;
  const indexByStatus = {
    in_progress: 0,
    ready_acceptance: 1,
    acceptance_requested: 1,
    rectifying: 0,
    accepted: 2,
    settlement_requested: 3,
    settled: 4
  };
  const activeIndex = indexByStatus[project.status] ?? 0;
  const steps = ["施工进度", "申请验收", "验收通过", "申请结算", "完成结算"];
  els.flow.innerHTML = steps
    .map((name, index) => {
      const cls = index < activeIndex ? "done" : index === activeIndex ? "current" : "";
      return `<div class="flow-step ${cls}"><span>步骤 ${index + 1}</span><strong>${name}</strong></div>`;
    })
    .join("");
}

function renderTimeline(project) {
  if (!els.timeline || !project) return;
  const events = [...project.events].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  els.timeline.innerHTML = `
    <div class="timeline">
      ${events
        .map(event => `
          <div class="event">
            <strong>${event.type}</strong>
            <p>${event.actor}：${event.message}</p>
            <time>${dateTime(event.createdAt)}</time>
          </div>
        `)
        .join("")}
    </div>
  `;
}

function setFormDisabled(form, disabled) {
  if (!form) return;
  form.setAttribute("aria-disabled", disabled ? "true" : "false");
  [...form.elements].forEach(element => {
    if (element.tagName !== "BUTTON") return;
    element.disabled = disabled;
  });
}

function renderForms(project) {
  if (!project) return;

  els.progressForm.progress.value = project.progress;
  els.progressForm.stage.value = project.stage;
  els.progressForm.summary.value = "";
  els.progressForm.blockers.value = "";

  els.acceptanceForm.scope.value = project.name;
  els.acceptanceForm.evidence.value = "";
  els.reviewForm.comment.value = "";
  els.settlementForm.requestedAmount.value = Math.max(project.contractAmount - project.paidAmount, 1);
  els.settlementForm.deduction.value = 0;
  els.settlementForm.reason.value = "";
  els.payForm.payComment.value = "";

  const hasPendingAcceptance = project.acceptanceRequests.some(item => item.status === "pending");
  const hasApprovedAcceptance = project.acceptanceRequests.some(item => item.status === "approved");
  const hasPendingSettlement = project.settlementRequests.some(item => item.status === "pending");
  const hasPaidSettlement = project.settlementRequests.some(item => item.status === "paid");

  const contractorBlocked = !isContractorActive();

  setFormDisabled(els.progressForm, project.status === "settled" || contractorBlocked);
  setFormDisabled(els.acceptanceForm, project.progress < 100 || hasPendingAcceptance || hasApprovedAcceptance || contractorBlocked);
  setFormDisabled(els.reviewForm, !hasPendingAcceptance);
  setFormDisabled(els.settlementForm, !hasApprovedAcceptance || hasPendingSettlement || hasPaidSettlement || contractorBlocked);
  setFormDisabled(els.payForm, !hasPendingSettlement);
}

function renderMyRegistrations() {
  if (!els.myRegistrationList) return;
  const user = currentUser();
  const allRegs = state.data.registrationRequests || [];
  const myRegs = allRegs.filter(r => {
    if (user.role === "contractor" && user.company) {
      return r.companyName === user.company;
    }
    return r.contactPerson === user.name;
  }).sort((a, b) => new Date(b.submittedAt) - new Date(a.submittedAt));

  if (myRegs.length === 0) {
    els.myRegistrationList.innerHTML = `<div class="empty-state">暂无申请记录</div>`;
    return;
  }

  els.myRegistrationList.innerHTML = myRegs.map(reg => `
    <div class="reg-card">
      <div class="reg-card-head">
        <strong>${reg.companyName}</strong>
        <span class="badge ${regBadgeClass(reg.status)}">${reg.statusText}</span>
      </div>
      <div class="reg-card-meta">
        <span>联系人：${reg.contactPerson}</span>
        <span>联系方式：${reg.contactInfo}</span>
        <span>提交时间：${dateTime(reg.submittedAt)}</span>
        ${reg.reviewedAt ? `<span>审批时间：${dateTime(reg.reviewedAt)}</span>` : ""}
        ${reg.reviewedBy ? `<span>审批人：${reg.reviewedBy}</span>` : ""}
      </div>
      ${reg.rejectReason ? `<div class="reject-reason">拒绝原因：${reg.rejectReason}</div>` : ""}
    </div>
  `).join("");
}

function renderApprovalStats() {
  if (!els.approvalStats) return;
  const regs = state.data.registrationRequests || [];
  const pending = regs.filter(r => r.status === "pending").length;
  const approved = regs.filter(r => r.status === "approved").length;
  const rejected = regs.filter(r => r.status === "rejected").length;

  els.approvalStats.innerHTML = [
    ["待审批", pending, "amber"],
    ["已通过", approved, "green"],
    ["已拒绝", rejected, "red"]
  ].map(([label, value, color]) => `
    <div class="stat">
      <span>${label}</span>
      <strong style="color: var(--${color})">${value}</strong>
    </div>
  `).join("");
}

function renderPendingApprovals() {
  if (!els.pendingApprovalList) return;
  const regs = (state.data.registrationRequests || []).filter(r => r.status === "pending");

  if (regs.length === 0) {
    els.pendingApprovalList.innerHTML = `<div class="empty-state">暂无待审批的注册申请</div>`;
    return;
  }

  els.pendingApprovalList.innerHTML = `<div class="approval-list">${regs.map(reg => `
    <div class="approval-card" data-reg-id="${reg.id}">
      <div class="approval-card-head">
        <strong>${reg.companyName}</strong>
        <span class="badge amber">待审批</span>
      </div>
      <div class="approval-card-info">
        <span>联系人：${reg.contactPerson}</span>
        <span>联系方式：${reg.contactInfo}</span>
        <span>提交时间：${dateTime(reg.submittedAt)}</span>
        <span>申请编号：${reg.id}</span>
      </div>
      <div class="approval-actions">
        <label>拒绝原因（拒绝时必填）
          <textarea name="rejectReason_${reg.id}" rows="2" placeholder="如拒绝请填写原因"></textarea>
        </label>
        <button type="button" class="btn-approve" data-action="approve" data-reg-id="${reg.id}">通过</button>
        <button type="button" class="btn-reject" data-action="reject" data-reg-id="${reg.id}">拒绝</button>
      </div>
    </div>
  `).join("")}</div>`;
}

function renderApprovalHistory() {
  if (!els.approvalHistoryList) return;
  const regs = (state.data.registrationRequests || [])
    .filter(r => r.status !== "pending")
    .sort((a, b) => new Date(b.reviewedAt) - new Date(a.reviewedAt));

  if (regs.length === 0) {
    els.approvalHistoryList.innerHTML = `<div class="empty-state">暂无审批历史记录</div>`;
    return;
  }

  els.approvalHistoryList.innerHTML = `<div class="approval-list">${regs.map(reg => `
    <div class="history-card">
      <div class="history-card-head">
        <strong>${reg.companyName}</strong>
        <span class="badge ${regBadgeClass(reg.status)}">${reg.statusText}</span>
      </div>
      <div class="history-card-meta">
        <span>联系人：${reg.contactPerson}</span>
        <span>联系方式：${reg.contactInfo}</span>
        <span>提交时间：${dateTime(reg.submittedAt)}</span>
      </div>
      <div class="history-review">
        <span>审批人：${reg.reviewedBy}｜审批时间：${dateTime(reg.reviewedAt)}</span>
        ${reg.rejectReason ? `<div class="reject-reason" style="margin-top:6px">拒绝原因：${reg.rejectReason}</div>` : ""}
      </div>
    </div>
  `).join("")}</div>`;
}

function render() {
  if (!state.data) return;

  renderUsers();

  if (state.currentPage === "projects") {
    const project = currentProject();
    renderStats();
    renderProjectList();
    renderSummary(project);
    renderFlow(project);
    renderTimeline(project);
    renderForms(project);
  } else if (state.currentPage === "register") {
    renderMyRegistrations();
  } else if (state.currentPage === "approval") {
    renderApprovalStats();
    renderPendingApprovals();
    renderApprovalHistory();
  }
}

async function postAction(path, body) {
  const payload = await request(path, {
    method: "POST",
    body: JSON.stringify(body)
  });
  if (payload.project) {
    state.data.projects = state.data.projects.map(project => (project.id === payload.project.id ? payload.project : project));
  }
  if (payload.users) {
    state.data.users = payload.users;
  }
  if (payload.request) {
    state.data.registrationRequests = state.data.registrationRequests.map(r =>
      r.id === payload.request.id ? payload.request : r
    );
  }
  render();
}

function formData(form) {
  return Object.fromEntries(new FormData(form).entries());
}

async function handleRegisterSubmit(event) {
  event.preventDefault();
  const body = formData(els.registerForm);
  try {
    const payload = await request("/api/register", {
      method: "POST",
      body: JSON.stringify(body)
    });
    if (payload.request) {
      state.data.registrationRequests.unshift(payload.request);
    }
    els.registerForm.reset();
    showToast("注册申请已提交，请等待管理员审核");
    render();
  } catch (error) {
    showToast(error.message, "error");
  }
}

async function handleApprovalAction(event) {
  const btn = event.target.closest("[data-action]");
  if (!btn) return;
  const regId = btn.dataset.regId;
  const action = btn.dataset.action;
  const user = currentUser();

  try {
    const body = { reviewedBy: user.name };
    if (action === "reject") {
      const textarea = document.querySelector(`textarea[name="rejectReason_${regId}"]`);
      const reason = textarea?.value.trim();
      if (!reason) {
        showToast("拒绝时必须填写拒绝原因", "error");
        return;
      }
      body.rejectReason = reason;
    }
    await postAction(`/api/registration-requests/${regId}/${action}`, body);
    showToast(action === "approve" ? "已通过注册申请，账号已激活" : "已拒绝注册申请");
  } catch (error) {
    showToast(error.message, "error");
  }
}

function bindEvents() {
  els.roleSelect.addEventListener("change", event => {
    state.selectedUserId = event.target.value;
    if (state.currentPage === "approval" && !isAdmin()) {
      switchPage("projects");
    }
    render();
  });

  els.reloadBtn.addEventListener("click", () => {
    loadData(true).then(() => showToast("已刷新")).catch(error => showToast(error.message, "error"));
  });

  els.navBtns.forEach(btn => {
    btn.addEventListener("click", () => switchPage(btn.dataset.page));
  });

  els.projectList.addEventListener("click", event => {
    const card = event.target.closest("[data-project-id]");
    if (!card) return;
    state.selectedProjectId = card.dataset.projectId;
    render();
  });

  els.progressForm.addEventListener("submit", async event => {
    event.preventDefault();
    if (!isContractorActive()) {
      showToast("账号未激活，无法进行操作，请联系管理员", "error");
      return;
    }
    const project = currentProject();
    const user = currentUser();
    const body = formData(els.progressForm);
    body.progress = Number(body.progress);
    body.reporter = user.name;
    try {
      await postAction(`/api/projects/${project.id}/progress`, body);
      showToast("进度已提交");
    } catch (error) {
      showToast(error.message, "error");
    }
  });

  els.acceptanceForm.addEventListener("submit", async event => {
    event.preventDefault();
    if (!isContractorActive()) {
      showToast("账号未激活，无法进行操作，请联系管理员", "error");
      return;
    }
    const project = currentProject();
    const user = currentUser();
    const body = formData(els.acceptanceForm);
    body.requestedBy = user.name;
    try {
      await postAction(`/api/projects/${project.id}/acceptance`, body);
      showToast("验收申请已提交");
    } catch (error) {
      showToast(error.message, "error");
    }
  });

  els.reviewForm.addEventListener("submit", async event => {
    event.preventDefault();
    const project = currentProject();
    const user = currentUser();
    const body = formData(els.reviewForm);
    body.reviewedBy = user.name;
    try {
      await postAction(`/api/projects/${project.id}/acceptance-review`, body);
      showToast("验收结论已提交");
    } catch (error) {
      showToast(error.message, "error");
    }
  });

  els.settlementForm.addEventListener("submit", async event => {
    event.preventDefault();
    if (!isContractorActive()) {
      showToast("账号未激活，无法进行操作，请联系管理员", "error");
      return;
    }
    const project = currentProject();
    const user = currentUser();
    const body = formData(els.settlementForm);
    body.requestedAmount = Number(body.requestedAmount);
    body.deduction = Number(body.deduction || 0);
    body.requestedBy = user.name;
    try {
      await postAction(`/api/projects/${project.id}/settlement`, body);
      showToast("结算申请已提交");
    } catch (error) {
      showToast(error.message, "error");
    }
  });

  els.payForm.addEventListener("submit", async event => {
    event.preventDefault();
    const project = currentProject();
    const user = currentUser();
    const body = formData(els.payForm);
    body.paidBy = user.name;
    try {
      await postAction(`/api/projects/${project.id}/settlement-pay`, body);
      showToast("结算已确认");
    } catch (error) {
      showToast(error.message, "error");
    }
  });

  els.registerForm.addEventListener("submit", handleRegisterSubmit);

  els.pendingApprovalList.addEventListener("click", handleApprovalAction);
}

bindEvents();
loadData(false).catch(error => showToast(error.message, "error"));
