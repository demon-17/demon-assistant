const storeKey = "guildforge-ff-state";

const ranks = ["Bronze", "Silver", "Gold", "Platinum", "Diamond", "Heroic", "Master", "Grandmaster"];
const posts = ["Guild Leader", "Acting Leader", "Elder", "Member"];
const roles = ["Rusher", "Support", "Sniper", "IGL", "All-rounder"];
const demoMemberNames = ["NovaK", "Rift", "Mira", "Bolt"];

const starterState = {
  guild: { uid: "1234567890", post: "Guild Leader", region: "India", entered: false },
  members: [],
  kickLog: [],
  tasks: [],
  events: [],
  recruitment: { minRank: "Diamond", minActivity: 4, micRequired: true, scrimRequired: true }
};

let state = loadState();

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(storeKey));
    return normalizeState(saved);
  } catch {
    return structuredClone(starterState);
  }
}

function saveState() {
  localStorage.setItem(storeKey, JSON.stringify(state));
  showSaveStatus();
}

function normalizeState(saved) {
  if (!saved || typeof saved !== "object") return structuredClone(starterState);

  const merged = { ...structuredClone(starterState), ...saved };
  merged.guild = { ...starterState.guild, ...(saved.guild || {}) };
  if (!merged.guild.uid && saved.guild?.name) merged.guild.uid = saved.guild.name;
  if (!posts.includes(merged.guild.post)) merged.guild.post = "Guild Leader";
  merged.guild.uid = String(merged.guild.uid || starterState.guild.uid).replace(/\D/g, "").slice(0, 16) || starterState.guild.uid;
  merged.members = Array.isArray(saved.members) ? saved.members.map(normalizeMember).filter(Boolean) : [];
  if (isDemoRoster(merged.members)) merged.members = [];
  merged.kickLog = Array.isArray(saved.kickLog) ? saved.kickLog.map(normalizeKickLog).filter(Boolean) : [];
  merged.tasks = Array.isArray(saved.tasks) ? saved.tasks.map(normalizeTask).filter(Boolean) : starterState.tasks;
  merged.events = Array.isArray(saved.events) ? saved.events.map(normalizeEvent).filter(Boolean) : starterState.events;
  merged.recruitment = { ...starterState.recruitment, ...(saved.recruitment || {}) };
  return merged;
}

function normalizeMember(member) {
  if (!member?.name) return null;
  return {
    id: member.id || crypto.randomUUID(),
    name: String(member.name).trim().slice(0, 32),
    role: roles.includes(member.role) ? member.role : "All-rounder",
    rank: ranks.includes(member.rank) ? member.rank : "Gold",
    activity: Math.min(7, Math.max(0, Number(member.activity) || 0)),
    kd: Math.min(20, Math.max(0, Number(member.kd) || 0)),
    glory: Math.min(999999, Math.max(0, Number(member.glory) || 0)),
    online: Boolean(member.online),
    verified: Boolean(member.verified)
  };
}

function isDemoRoster(members) {
  if (!members.length || members.length > demoMemberNames.length) return false;
  return members.every((member) => demoMemberNames.includes(member.name));
}

function normalizeKickLog(entry) {
  if (!entry?.name) return null;
  return {
    id: entry.id || crypto.randomUUID(),
    name: String(entry.name).trim().slice(0, 32),
    reason: String(entry.reason || "No reason added").trim().slice(0, 100),
    kickedAt: entry.kickedAt || new Date().toISOString()
  };
}

function normalizeTask(task) {
  if (!task?.title) return null;
  return {
    id: task.id || crypto.randomUUID(),
    title: String(task.title).trim().slice(0, 80),
    owner: String(task.owner || "").trim().slice(0, 32),
    priority: ["High", "Medium", "Low"].includes(task.priority) ? task.priority : "Medium",
    done: Boolean(task.done)
  };
}

function normalizeEvent(event) {
  if (!event?.title || !event?.date) return null;
  return {
    id: event.id || crypto.randomUUID(),
    title: String(event.title).trim().slice(0, 80),
    date: event.date,
    time: event.time || "20:00"
  };
}

function showSaveStatus() {
  const status = $("#saveStatus");
  if (!status) return;
  status.textContent = "Saved locally";
  status.classList.add("is-fresh");
  setTimeout(() => status.classList.remove("is-fresh"), 900);
}

function toast(message) {
  const el = $("#toast");
  el.textContent = message;
  el.classList.add("show");
  setTimeout(() => el.classList.remove("show"), 2200);
}

function rankValue(rank) {
  return Math.max(1, ranks.indexOf(rank) + 1);
}

function memberPower(member) {
  const rankScore = rankValue(member.rank) * 10;
  const activityScore = Number(member.activity) * 7;
  const kdScore = Math.min(Number(member.kd) * 8, 28);
  const cleanScore = member.verified ? 12 : -18;
  return Math.max(0, Math.round(rankScore + activityScore + kdScore + cleanScore));
}

function guildScore() {
  if (!state.members.length) return 0;
  const average = state.members.reduce((sum, member) => sum + memberPower(member), 0) / state.members.length;
  const taskBonus = state.tasks.filter((task) => task.done).length * 4;
  return Math.min(100, Math.round(average + taskBonus));
}

function onlineMembers() {
  return state.guild.entered ? state.members.filter((member) => member.online) : [];
}

function totalGlory() {
  return state.guild.entered ? state.members.reduce((sum, member) => sum + Number(member.glory || 0), 0) : 0;
}

function nextEvent() {
  const now = new Date();
  return [...state.events]
    .map((event) => ({ ...event, startsAt: new Date(`${event.date}T${event.time || "00:00"}`) }))
    .filter((event) => event.startsAt >= now)
    .sort((a, b) => a.startsAt - b.startsAt)[0];
}

function formatEventTime(event) {
  if (!event) return "None";
  return new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })
    .format(new Date(`${event.date}T${event.time}`));
}

function captainBrief() {
  const inactive = state.members.filter((member) => Number(member.activity) < 3);
  const unverified = state.members.filter((member) => !member.verified);
  const top = [...state.members].sort((a, b) => memberPower(b) - memberPower(a))[0];
  const event = nextEvent();
  const lines = [
    `Guild UID: ${state.guild.uid}`,
    `Post: ${state.guild.post}`,
    `Region: ${state.guild.region}`,
    `Guild entered: ${state.guild.entered ? "Yes" : "No"}`,
    `Guild score: ${guildScore()}/100`,
    `Marked online: ${onlineMembers().length}`,
    `Entered glory: ${totalGlory().toLocaleString()}`,
    top ? `Top form: ${top.name}, ${top.rank} ${top.role}, ${memberPower(top)} power` : "Top form: add members to calculate.",
    event ? `Next room: ${event.title} at ${formatEventTime(event)}` : "Next room: schedule one practice or ranked push.",
    inactive.length ? `Check-in needed: ${inactive.map((m) => m.name).join(", ")}` : "Activity: no urgent inactivity flags.",
    unverified.length ? `Fair-play verification pending: ${unverified.map((m) => m.name).join(", ")}` : "Fair play: roster is verified.",
    `Open tasks: ${state.tasks.filter((task) => !task.done).length}`
  ];
  return lines.join("\n");
}

function smartMoves() {
  const moves = [];
  const activeRate = state.members.length ? state.members.filter((m) => m.activity >= 4).length / state.members.length : 0;
  const unverified = state.members.filter((m) => !m.verified).length;
  if (!state.members.length) moves.push("Add the real guild member in Roster, then mark them online and enter their glory.");
  if (activeRate < 0.7) moves.push("Run a 10-minute activity check and remove ghost accounts after warning.");
  if (unverified) moves.push("Verify every new member before giving room passwords or promotion.");
  if (!nextEvent()) moves.push("Schedule a fixed weekly scrim so members know when to show up.");
  if (state.tasks.filter((task) => !task.done).length > 5) moves.push("Clear old tasks before adding new recruitment pushes.");
  if (!moves.length) moves.push("Push one ranked block and save match notes after each session.");
  return moves;
}

function renderDashboard() {
  $("#guildScore").textContent = guildScore();
  $("#memberCount").textContent = state.members.length;
  $("#onlineCount").textContent = onlineMembers().length;
  $("#gloryCount").textContent = totalGlory().toLocaleString();
  $("#activeCount").textContent = state.members.filter((member) => Number(member.activity) >= 4).length;
  $("#taskCount").textContent = state.tasks.filter((task) => !task.done).length;
  $("#nextEvent").textContent = formatEventTime(nextEvent());
  $("#captainBrief").textContent = captainBrief();
  $("#priorityMoves").innerHTML = smartMoves().map((move) => `<li class="task-item"><div class="item-copy"><strong>${escapeHtml(move)}</strong><span>Suggested by demon assistant</span></div></li>`).join("");
  $("#liveGuildTitle").textContent = state.guild.entered
    ? `Guild UID ${state.guild.uid} is open for manual tracking.`
    : "Enter guild info, then add real members in Roster.";
  $("#liveOnlineCount").textContent = onlineMembers().length;
  $("#liveGloryCount").textContent = totalGlory().toLocaleString();
  $("#liveGuildPanel").classList.toggle("is-locked", !state.guild.entered);
}

function renderRoster() {
  const query = $("#memberSearch").value.trim().toLowerCase();
  const role = $("#roleFilter").value;
  const members = state.members.filter((member) => {
    const matchesQuery = member.name.toLowerCase().includes(query) || member.rank.toLowerCase().includes(query);
    const matchesRole = role === "all" || member.role === role;
    return matchesQuery && matchesRole;
  });

  $("#rosterList").innerHTML = members.map((member) => `
    <article class="member-card">
      <div class="member-top">
        <div>
          <h4>${escapeHtml(member.name)}</h4>
          <span class="badge gold">${escapeHtml(member.role)}</span>
        </div>
        <span class="badge ${member.online ? "good" : ""}">${member.online ? "Online" : "Offline"}</span>
      </div>
      <div class="member-stats">
        <span><strong>${escapeHtml(member.rank)}</strong>rank</span>
        <span><strong>${Number(member.activity)}/7</strong>active</span>
        <span><strong>${Number(member.kd).toFixed(1)}</strong>K/D</span>
        <span><strong>${Number(member.glory || 0).toLocaleString()}</strong>glory</span>
        <span><strong>${member.verified ? "Yes" : "No"}</strong>verified</span>
        <span><strong>${member.online ? "Live" : "Away"}</strong>status</span>
      </div>
      <div class="member-top">
        <span class="badge">Power ${memberPower(member)}</span>
        <div class="item-actions">
          <button class="mini-button" title="Toggle online" data-toggle-online="${member.id}"><i data-lucide="${member.online ? "wifi-off" : "wifi"}"></i></button>
          <button class="danger-button" data-kick-member="${member.id}">Kick</button>
        </div>
      </div>
    </article>
  `).join("");

  $("#kickLog").innerHTML = state.kickLog.length
    ? state.kickLog.map((entry) => `
      <li class="event-item">
        <div class="item-copy">
          <strong>${escapeHtml(entry.name)} kicked</strong>
          <span>${escapeHtml(entry.reason)} - ${new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date(entry.kickedAt))}</span>
        </div>
      </li>
    `).join("")
    : `<li class="event-item"><div class="item-copy"><strong>No kicks recorded</strong><span>Kick actions in this website will appear here.</span></div></li>`;
}

function renderPlanner() {
  $("#taskList").innerHTML = state.tasks.map((task) => `
    <li class="task-item ${task.done ? "done" : ""}">
      <div class="item-copy">
        <strong>${escapeHtml(task.title)}</strong>
        <span>${escapeHtml(task.priority)} priority${task.owner ? ` - ${escapeHtml(task.owner)}` : ""}</span>
      </div>
      <div class="item-actions">
        <button class="mini-button" title="Toggle done" data-toggle-task="${task.id}"><i data-lucide="${task.done ? "rotate-ccw" : "check"}"></i></button>
        <button class="mini-button" title="Delete task" data-remove-task="${task.id}"><i data-lucide="trash-2"></i></button>
      </div>
    </li>
  `).join("");

  $("#eventList").innerHTML = [...state.events]
    .sort((a, b) => `${a.date}T${a.time}`.localeCompare(`${b.date}T${b.time}`))
    .map((event) => `
      <li class="event-item">
        <div class="item-copy">
          <strong>${escapeHtml(event.title)}</strong>
          <span>${formatEventTime(event)}</span>
        </div>
        <button class="mini-button" title="Delete event" data-remove-event="${event.id}"><i data-lucide="trash-2"></i></button>
      </li>
    `).join("");
}

function renderRecruitment() {
  $("#minRank").value = state.recruitment.minRank;
  $("#minActivity").value = state.recruitment.minActivity;
  $("#activityOutput").textContent = state.recruitment.minActivity;
  $("#micRequired").checked = state.recruitment.micRequired;
  $("#scrimRequired").checked = state.recruitment.scrimRequired;
  $("#recruitPost").value = makeRecruitPost();
}

function makeRecruitPost() {
  const extras = [
    state.recruitment.micRequired ? "mic or clear chat calls" : "respectful chat comms",
    state.recruitment.scrimRequired ? "scrim-ready mindset" : "ranked grind mindset",
    "no hacks, scripts, mod menus, or toxic behavior"
  ];
  return [
    `Guild UID ${state.guild.uid} is recruiting legit Free Fire players.`,
    `Post: ${state.guild.post}`,
    `Region: ${state.guild.region}`,
    `Minimum rank: ${state.recruitment.minRank}`,
    `Activity: ${state.recruitment.minActivity}+ days per week`,
    `Need: ${extras.join(", ")}`,
    "",
    "We run ranked pushes, practice rooms, fair rotations, and clean promotion rules.",
    "DM with your IGN, UID, rank, role, and usual play time."
  ].join("\n");
}

function renderRules() {
  $("#pledgeText").textContent = `I play as ${state.guild.post} for guild UID ${state.guild.uid} without cheats, scripts, exploit abuse, paid boosting, or toxic room behavior. I will report suspicious play with proof and protect the guild's reputation.`;
}

function renderGuildText() {
  renderDashboard();
  renderRecruitment();
  renderRules();
  if (window.lucide) lucide.createIcons();
}

function renderAll() {
  $("#guildUid").value = state.guild.uid;
  $("#guildPost").value = state.guild.post;
  $("#guildRegion").value = state.guild.region;
  $("#guildEnteredStatus").textContent = state.guild.entered
    ? `Entered as ${state.guild.post}. Add members in Roster to update stats.`
    : "This site tracks only members you add here.";
  $("#enterGuild").innerHTML = `<i data-lucide="${state.guild.entered ? "refresh-cw" : "log-in"}"></i>${state.guild.entered ? "Refresh" : "Enter"}`;
  $("#todayLabel").textContent = new Intl.DateTimeFormat(undefined, { weekday: "long", month: "short", day: "numeric" }).format(new Date());
  renderDashboard();
  renderRoster();
  renderPlanner();
  renderRecruitment();
  renderRules();
  if (window.lucide) lucide.createIcons();
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

function copyText(text, message) {
  navigator.clipboard.writeText(text).then(() => toast(message)).catch(() => toast("Copy blocked by browser"));
}

function bindEvents() {
  $$(".nav-button").forEach((button) => {
    button.addEventListener("click", () => {
      $$(".nav-button").forEach((item) => item.classList.remove("is-active"));
      button.classList.add("is-active");
      $$(".view").forEach((view) => view.classList.remove("is-visible"));
      $(`#${button.dataset.view}`).classList.add("is-visible");
      $("#viewTitle").textContent = button.textContent.trim() === "Dashboard" ? "Guild Command Center" : button.textContent.trim();
    });
  });

  const guildFieldMap = { guildUid: "uid", guildPost: "post", guildRegion: "region" };
  Object.keys(guildFieldMap).forEach((id) => {
    const field = $(`#${id}`);
    const eventName = field.tagName === "INPUT" ? "input" : "change";
    field.addEventListener(eventName, (event) => {
      const key = guildFieldMap[id];
      const value = key === "uid" ? event.target.value.replace(/\D/g, "").slice(0, 16) : event.target.value;
      event.target.value = value;
      state.guild[key] = value || starterState.guild[key];
      state.guild.entered = false;
      saveState();
      $("#guildEnteredStatus").textContent = "Press Enter again to unlock live member stats.";
      $("#enterGuild").innerHTML = '<i data-lucide="log-in"></i>Enter';
      renderGuildText();
    });
  });

  $("#enterGuild").addEventListener("click", () => {
    state.guild.entered = Boolean(state.guild.uid && state.guild.post && state.guild.region);
    saveState();
    renderAll();
    toast(state.guild.entered ? "Guild entered. Add members in Roster." : "Add guild info first");
  });

  $("#goRoster").addEventListener("click", () => {
    $$(".nav-button").forEach((item) => item.classList.toggle("is-active", item.dataset.view === "roster"));
    $$(".view").forEach((view) => view.classList.toggle("is-visible", view.id === "roster"));
    $("#viewTitle").textContent = "Roster";
    $("#memberForm").scrollIntoView({ behavior: "smooth", block: "start" });
  });

  $("#memberForm").addEventListener("submit", (event) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    state.members.push({
      id: crypto.randomUUID(),
      name: form.get("name").trim(),
      role: form.get("role"),
      rank: form.get("rank"),
      activity: Number(form.get("activity")),
      kd: Number(form.get("kd")),
      glory: Number(form.get("glory")),
      online: form.get("online") === "on",
      verified: form.get("verified") === "on"
    });
    event.currentTarget.reset();
    event.currentTarget.activity.value = 4;
    event.currentTarget.kd.value = 1.5;
    event.currentTarget.glory.value = 0;
    event.currentTarget.online.checked = false;
    event.currentTarget.verified.checked = true;
    saveState();
    renderAll();
    toast("Member added");
  });

  $("#memberSearch").addEventListener("input", renderRoster);
  $("#roleFilter").addEventListener("change", renderRoster);

  document.addEventListener("click", (event) => {
    const kickMember = event.target.closest("[data-kick-member]");
    const toggleTask = event.target.closest("[data-toggle-task]");
    const removeTask = event.target.closest("[data-remove-task]");
    const removeEvent = event.target.closest("[data-remove-event]");
    const toggleOnline = event.target.closest("[data-toggle-online]");

    if (kickMember) {
      const member = state.members.find((item) => item.id === kickMember.dataset.kickMember);
      if (!member) return;
      const reason = prompt(`Kick ${member.name} from this website roster? Add reason:`, "Inactive / rule break");
      if (reason === null) return;
      state.members = state.members.filter((item) => item.id !== member.id);
      state.kickLog.unshift({
        id: crypto.randomUUID(),
        name: member.name,
        reason: reason.trim() || "No reason added",
        kickedAt: new Date().toISOString()
      });
      saveState();
      renderAll();
      toast(`${member.name} kicked from roster`);
    }
    if (toggleOnline) {
      const member = state.members.find((item) => item.id === toggleOnline.dataset.toggleOnline);
      if (member) member.online = !member.online;
      saveState();
      renderAll();
    }
    if (toggleTask) {
      const task = state.tasks.find((item) => item.id === toggleTask.dataset.toggleTask);
      if (task) task.done = !task.done;
      saveState();
      renderAll();
    }
    if (removeTask) {
      state.tasks = state.tasks.filter((task) => task.id !== removeTask.dataset.removeTask);
      saveState();
      renderAll();
    }
    if (removeEvent) {
      state.events = state.events.filter((item) => item.id !== removeEvent.dataset.removeEvent);
      saveState();
      renderAll();
    }
  });

  $("#taskForm").addEventListener("submit", (event) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    state.tasks.push({
      id: crypto.randomUUID(),
      title: form.get("title").trim(),
      owner: form.get("owner").trim(),
      priority: form.get("priority"),
      done: false
    });
    event.currentTarget.reset();
    saveState();
    renderAll();
    toast("Task added");
  });

  $("#eventForm").addEventListener("submit", (event) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    state.events.push({
      id: crypto.randomUUID(),
      title: form.get("title").trim(),
      date: form.get("date"),
      time: form.get("time")
    });
    event.currentTarget.reset();
    saveState();
    renderAll();
    toast("Event scheduled");
  });

  $("#minRank").addEventListener("change", (event) => {
    state.recruitment.minRank = event.target.value;
    saveState();
    renderRecruitment();
  });
  $("#minActivity").addEventListener("input", (event) => {
    state.recruitment.minActivity = Number(event.target.value);
    saveState();
    renderRecruitment();
  });
  $("#micRequired").addEventListener("change", (event) => {
    state.recruitment.micRequired = event.target.checked;
    saveState();
    renderRecruitment();
  });
  $("#scrimRequired").addEventListener("change", (event) => {
    state.recruitment.scrimRequired = event.target.checked;
    saveState();
    renderRecruitment();
  });

  $("#generateRecruit").addEventListener("click", () => {
    $("#recruitPost").value = makeRecruitPost();
    toast("Recruitment post refreshed");
  });
  $("#copyRecruit").addEventListener("click", () => copyText($("#recruitPost").value, "Recruitment post copied"));
  $("#copyBrief").addEventListener("click", () => copyText($("#captainBrief").textContent, "Captain brief copied"));
  $("#copyPledge").addEventListener("click", () => copyText($("#pledgeText").textContent, "Pledge copied"));

  $("#addSmartTask").addEventListener("click", () => {
    state.tasks.push({ id: crypto.randomUUID(), title: smartMoves()[0], owner: "Leader", priority: "High", done: false });
    saveState();
    renderAll();
    toast("Priority move added");
  });

  $("#clearKickLog").addEventListener("click", () => {
    state.kickLog = [];
    saveState();
    renderRoster();
    toast("Kick log cleared");
  });

  $("#resetData").addEventListener("click", () => {
    state = structuredClone(starterState);
    saveState();
    renderAll();
    toast("Guild data cleared");
  });

  $("#exportData").addEventListener("click", () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `${state.guild.uid || "guild"}-demon-assistant.json`;
    link.click();
    URL.revokeObjectURL(link.href);
  });

  $("#importData").addEventListener("change", async (event) => {
    const file = event.target.files[0];
    if (!file) return;
    try {
      state = normalizeState(JSON.parse(await file.text()));
      saveState();
      renderAll();
      toast("Guild data imported");
    } catch {
      toast("Import failed");
    } finally {
      event.target.value = "";
    }
  });
}

bindEvents();
renderAll();
