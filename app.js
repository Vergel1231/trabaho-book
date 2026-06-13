const STORAGE_KEY = "trabaho-book-state-v1";
const APP_VERSION = "v2";

const state = loadState();
let activeFilter = "all";
let currentJobId = null;
let deferredPrompt = null;

const $ = (id) => document.getElementById(id);

const views = ["homeView", "jobView", "detailView", "profileView"];

function defaultState() {
  const today = todayString();
  return {
    worker: {
      name: "Mang Juan",
      phone: "",
      services: "Plumbing, electrical, appliance repair",
      area: "Lugar / serbisyo mo",
      bio: "Home service. Tawag o text para magpa-schedule."
    },
    jobs: [
      {
        id: createId(),
        customerName: "Sample Customer",
        customerPhone: "0917 000 0000",
        address: "Brgy. San Isidro, tapat ng chapel",
        serviceType: "Appliance repair",
        status: "confirmed",
        jobDate: today,
        jobTime: "14:00",
        price: 800,
        paid: 300,
        notes: "Washing machine, ayaw umikot",
        createdAt: Date.now()
      }
    ]
  };
}

function loadState() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved ? JSON.parse(saved) : defaultState();
  } catch {
    return defaultState();
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  render();
}

function showView(viewId) {
  views.forEach((id) => $(id).classList.toggle("active", id === viewId));
  document.querySelectorAll(".bottom-nav button").forEach((button) => {
    button.classList.toggle("active", button.dataset.open === viewId || (viewId === "homeView" && button.textContent === "Trabaho"));
  });
  if (viewId === "profileView") fillProfileForm();
}

function showToast(message) {
  const toast = $("toast");
  toast.textContent = message;
  toast.classList.add("show");
  setTimeout(() => toast.classList.remove("show"), 2200);
}

function todayString(offset = 0) {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function createId() {
  if (typeof crypto !== "undefined" && crypto.randomUUID) return crypto.randomUUID();
  return `job-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function peso(value) {
  return `P${Number(value || 0).toLocaleString("en-PH")}`;
}

function balance(job) {
  return Math.max(0, Number(job.price || 0) - Number(job.paid || 0));
}

function statusText(status) {
  return {
    pending: "Hindi pa confirmed",
    confirmed: "Confirmed",
    done: "Tapos na",
    cancelled: "Cancelled"
  }[status] || status;
}

function formatDate(job) {
  const date = job.jobDate || "";
  const time = job.jobTime ? ` ${job.jobTime}` : "";
  return `${date}${time}`;
}

function filteredJobs() {
  const query = $("searchInput")?.value.trim().toLowerCase() || "";
  return state.jobs
    .filter((job) => {
      if (activeFilter === "today") return job.jobDate === todayString();
      if (activeFilter === "tomorrow") return job.jobDate === todayString(1);
      if (activeFilter === "unpaid") return balance(job) > 0 && job.status !== "cancelled";
      return true;
    })
    .filter((job) => {
      if (!query) return true;
      return [job.customerName, job.customerPhone, job.address, job.serviceType, job.notes]
        .join(" ")
        .toLowerCase()
        .includes(query);
    })
    .sort((a, b) => `${a.jobDate}${a.jobTime}`.localeCompare(`${b.jobDate}${b.jobTime}`));
}

function render() {
  $("workerNameDisplay").textContent = state.worker.name || "Technician";
  $("workerAreaDisplay").textContent = state.worker.area || state.worker.services || "Lugar / serbisyo mo";

  $("todayCount").textContent = state.jobs.filter((job) => job.jobDate === todayString()).length;
  $("tomorrowCount").textContent = state.jobs.filter((job) => job.jobDate === todayString(1)).length;
  $("unpaidCount").textContent = state.jobs.filter((job) => balance(job) > 0 && job.status !== "cancelled").length;

  const list = $("jobList");
  const jobs = filteredJobs();
  list.innerHTML = "";

  if (!jobs.length) {
    list.innerHTML = `<div class="empty">Walang trabaho sa listahang ito.</div>`;
    renderProfileCard();
    return;
  }

  jobs.forEach((job) => {
    const card = document.createElement("button");
    card.className = "job-card";
    card.type = "button";
    card.innerHTML = `
      <div>
        <h3>${escapeHtml(job.customerName || "Walang pangalan")}</h3>
        <p>${escapeHtml(job.serviceType || "Serbisyo")} - ${escapeHtml(formatDate(job))}</p>
        <p>${escapeHtml(job.address || "Walang address")}</p>
      </div>
      <span class="badge ${balance(job) ? "unpaid" : ""}">${balance(job) ? `Utang ${peso(balance(job))}` : statusText(job.status)}</span>
    `;
    card.addEventListener("click", () => openDetail(job.id));
    list.appendChild(card);
  });

  renderProfileCard();
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  }[char]));
}

function clearJobForm() {
  currentJobId = null;
  $("jobFormTitle").textContent = "Bagong Trabaho";
  $("jobForm").reset();
  $("jobId").value = "";
  $("jobDate").value = todayString();
  $("serviceType").value = state.jobs[0]?.serviceType || "Appliance repair";
  $("status").value = "confirmed";
}

function editJob(id) {
  const job = state.jobs.find((item) => item.id === id);
  if (!job) return;
  currentJobId = id;
  $("jobFormTitle").textContent = "Ayusin Trabaho";
  Object.entries(job).forEach(([key, value]) => {
    const input = $(key);
    if (input) input.value = value ?? "";
  });
  $("jobId").value = id;
  showView("jobView");
}

function saveJob(event) {
  event.preventDefault();
  const formJob = {
    id: $("jobId").value || createId(),
    customerName: $("customerName").value.trim(),
    customerPhone: $("customerPhone").value.trim(),
    address: $("address").value.trim(),
    serviceType: $("serviceType").value,
    status: $("status").value,
    jobDate: $("jobDate").value,
    jobTime: $("jobTime").value,
    price: Number($("price").value || 0),
    paid: Number($("paid").value || 0),
    notes: $("notes").value.trim(),
    createdAt: Date.now()
  };

  const index = state.jobs.findIndex((job) => job.id === formJob.id);
  if (index >= 0) {
    state.jobs[index] = { ...state.jobs[index], ...formJob };
  } else {
    state.jobs.unshift(formJob);
  }
  saveState();
  showToast("Na-save ang trabaho.");
  openDetail(formJob.id);
}

function openDetail(id) {
  const job = state.jobs.find((item) => item.id === id);
  if (!job) return;
  currentJobId = id;
  $("jobDetail").innerHTML = `
    <div class="detail-row"><strong>Customer</strong>${escapeHtml(job.customerName)} ${job.customerPhone ? `- ${escapeHtml(job.customerPhone)}` : ""}</div>
    <div class="detail-row"><strong>Schedule</strong>${escapeHtml(formatDate(job))} - ${statusText(job.status)}</div>
    <div class="detail-row"><strong>Address</strong>${escapeHtml(job.address)}</div>
    <div class="detail-row"><strong>Serbisyo</strong>${escapeHtml(job.serviceType)}</div>
    <div class="detail-row"><strong>Bayad</strong>Presyo ${peso(job.price)} / Bayad ${peso(job.paid)} <span class="balance">Balance ${peso(balance(job))}</span></div>
    <div class="detail-row"><strong>Notes</strong>${escapeHtml(job.notes || "Wala")}</div>
    <div class="detail-actions">
      <button class="primary" id="confirmMsgBtn">Confirmation</button>
      <button class="secondary" id="debtMsgBtn">Singil Message</button>
      <button class="secondary" id="markPaidBtn">Mark Paid</button>
      <button class="secondary" id="editJobBtn">Ayusin</button>
    </div>
  `;
  $("confirmMsgBtn").addEventListener("click", () => shareText(confirmationMessage(job), "Na-copy ang confirmation."));
  $("debtMsgBtn").addEventListener("click", () => shareText(debtMessage(job), "Na-copy ang singil message."));
  $("markPaidBtn").addEventListener("click", () => markPaid(job.id));
  $("editJobBtn").addEventListener("click", () => editJob(job.id));
  showView("detailView");
}

function confirmationMessage(job) {
  return `Confirmed po ang schedule ninyo: ${formatDate(job)}. Serbisyo: ${job.serviceType}. Technician: ${state.worker.name}. Contact: ${state.worker.phone || "text/call lang po"}. Address: ${job.address}`;
}

function debtMessage(job) {
  return `Magandang araw po. May balance pa po na ${peso(balance(job))} para sa ${job.serviceType} noong ${job.jobDate}. Salamat po. - ${state.worker.name}`;
}

async function shareText(text, copiedMessage) {
  if (navigator.share) {
    try {
      await navigator.share({ text });
      return;
    } catch {
      // User cancelled share; fall through to copy.
    }
  }
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    showToast(copiedMessage);
    return;
  }
  window.prompt("Kopyahin ang message:", text);
}

async function updateApp() {
  showToast("Ina-update ang app...");

  try {
    if ("serviceWorker" in navigator) {
      const registrations = await navigator.serviceWorker.getRegistrations();
      await Promise.all(registrations.map((registration) => registration.update()));
    }

    if ("caches" in window) {
      const keys = await caches.keys();
      await Promise.all(keys.filter((key) => key.startsWith("trabaho-book-")).map((key) => caches.delete(key)));
    }

    window.location.reload();
  } catch {
    showToast("Hindi na-update. Subukan ulit kapag may internet.");
  }
}

function markPaid(id) {
  const job = state.jobs.find((item) => item.id === id);
  if (!job) return;
  job.paid = Number(job.price || 0);
  job.status = "done";
  saveState();
  showToast("Marked paid.");
  openDetail(id);
}

function fillProfileForm() {
  $("workerName").value = state.worker.name || "";
  $("workerPhone").value = state.worker.phone || "";
  $("workerServices").value = state.worker.services || "";
  $("workerArea").value = state.worker.area || "";
  $("workerBio").value = state.worker.bio || "";
  renderProfileCard();
}

function saveProfile(event) {
  event.preventDefault();
  state.worker = {
    name: $("workerName").value.trim(),
    phone: $("workerPhone").value.trim(),
    services: $("workerServices").value.trim(),
    area: $("workerArea").value.trim(),
    bio: $("workerBio").value.trim()
  };
  saveState();
  showToast("Na-save ang profile.");
}

function profileText() {
  const worker = state.worker;
  return `${worker.name}\nSerbisyo: ${worker.services}\nLugar: ${worker.area}\nContact: ${worker.phone}\n${worker.bio}`;
}

function renderProfileCard() {
  const worker = state.worker;
  $("profileCard").innerHTML = `
    <h3>${escapeHtml(worker.name || "Technician")}</h3>
    <p><strong>Serbisyo:</strong> ${escapeHtml(worker.services || "Hindi pa nakalagay")}</p>
    <p><strong>Lugar:</strong> ${escapeHtml(worker.area || "Hindi pa nakalagay")}</p>
    <p><strong>Contact:</strong> ${escapeHtml(worker.phone || "Hindi pa nakalagay")}</p>
    <p>${escapeHtml(worker.bio || "")}</p>
  `;
}

function setFilter(filter) {
  activeFilter = filter;
  showView("homeView");
  render();
}

document.addEventListener("click", (event) => {
  const openTarget = event.target.closest("[data-open]");
  if (openTarget) showView(openTarget.dataset.open);

  const filterTarget = event.target.closest("[data-filter]");
  if (filterTarget) setFilter(filterTarget.dataset.filter);
});

$("newJobBtn").addEventListener("click", () => {
  clearJobForm();
  showView("jobView");
});

$("navAddBtn").addEventListener("click", () => {
  clearJobForm();
  showView("jobView");
});

$("clearFormBtn").addEventListener("click", clearJobForm);
$("jobForm").addEventListener("submit", saveJob);
$("profileForm").addEventListener("submit", saveProfile);
$("shareProfileBtn").addEventListener("click", () => shareText(profileText(), "Na-copy ang profile."));
$("updateAppBtn").addEventListener("click", updateApp);
$("searchInput").addEventListener("input", render);

window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  deferredPrompt = event;
  $("installBtn").hidden = false;
});

$("installBtn").addEventListener("click", async () => {
  if (!deferredPrompt) return;
  deferredPrompt.prompt();
  await deferredPrompt.userChoice;
  deferredPrompt = null;
  $("installBtn").hidden = true;
});

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register(`sw.js?${APP_VERSION}`);
  });
}

clearJobForm();
render();
