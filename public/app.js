import { loadOwnNetwork, loadPublishedNetwork, runInquiry } from "./runtime.js";

const $ = (id) => document.getElementById(id);

const state = {
  bundle: null,
  last: null,
};

function showError(err) {
  $("answer").classList.remove("empty");
  $("answer").textContent = err.message || String(err);
}

function renderMeta(directory, recordHint) {
  const shift = directory?.shift || {};
  $("meta-hospital").textContent = directory?.hospital || "—";
  $("meta-ward").textContent = directory?.ward || "—";
  $("meta-board").textContent = directory?.board || "—";
  $("meta-shift").textContent = shift.handed_over_at
    ? `${shift.outgoing} → ${shift.incoming}, handed over ${shift.handed_over_at}`
    : "—";
  if (recordHint) $("sample-note").textContent = recordHint;
}

function renderPanels(results) {
  const flags = results?.recorded_flags?.flags || [];
  const tasks = results?.outstanding_tasks?.tasks || [];
  const directory = results?.directory || null;

  $("flags-list").innerHTML = flags.length
    ? flags.map((flag) => `<li><span class="kind flag">${flag.kind.replace("_", " ")}</span>${escapeHtml(flag.label)}, Bed ${escapeHtml(flag.bed)} — ${escapeHtml(flag.note)}</li>`).join("")
    : "<li>No recorded flags in the last answer.</li>";
  $("tasks-list").innerHTML = tasks.length
    ? tasks.map((task) => `<li><span class="kind task">Open</span>${escapeHtml(task.label)}, Bed ${escapeHtml(task.bed)} — ${escapeHtml(task.task)}</li>`).join("")
    : "<li>No outstanding tasks in the last answer.</li>";
  $("directory-view").textContent = directory
    ? [
        directory.board,
        directory.ward,
        directory.hospital,
        directory.published_network ? `Published network: ${directory.published_network}` : "",
      ].filter(Boolean).join("\n")
    : "Ask Duty Brief about the board or the published network to fill this panel.";
}

function renderTrace(trace) {
  if (!trace?.length) {
    $("trace").hidden = true;
    return;
  }
  $("trace").hidden = false;
  $("trace-list").innerHTML = trace
    .map((step) => `<li><strong>${escapeHtml(step.agent)}</strong> — ${escapeHtml(step.detail)}</li>`)
    .join("");
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

async function ask(question) {
  if (!state.bundle) return;
  const inquiry = question.trim();
  if (!inquiry) return;
  $("ask-btn").disabled = true;
  $("answer").classList.remove("empty");
  $("answer").textContent = "Reading the handover record…";
  try {
    const result = await runInquiry(state.bundle.network, state.bundle.entry.front_man, inquiry, {
      mode: "grounded-record",
    });
    state.last = result;
    $("answer").textContent = result.brief;
    renderPanels(result.results);
    renderTrace(result.trace);
    if (result.results.directory) renderMeta(result.results.directory, result.results.directory.disclaimer);
  } catch (err) {
    showError(err);
  } finally {
    $("ask-btn").disabled = false;
  }
}

function settingsFromForm() {
  return {
    base_url: $("router-url").value.trim(),
    model: $("router-model").value.trim(),
    key: $("router-key").value,
  };
}

async function loadPeer() {
  const raw = $("peer-url").value.trim();
  if (!raw) return;
  let url;
  try {
    url = new URL(raw, window.location.origin);
  } catch {
    $("peer-status").textContent = "That is not a valid URL.";
    return;
  }
  const sameOrigin = url.origin === window.location.origin;
  if (!sameOrigin) {
    const dialog = $("consent");
    $("consent-origin").textContent = url.origin;
    $("consent-url").textContent = url.href;
    const agreed = await new Promise((resolve) => {
      const onOk = () => { cleanup(); resolve(true); };
      const onNo = () => { cleanup(); resolve(false); };
      function cleanup() {
        $("consent-ok").removeEventListener("click", onOk);
        $("consent-no").removeEventListener("click", onNo);
        dialog.close();
      }
      $("consent-ok").addEventListener("click", onOk);
      $("consent-no").addEventListener("click", onNo);
      dialog.showModal();
    });
    if (!agreed) {
      $("peer-status").textContent = "No other origin was contacted.";
      return;
    }
  }
  try {
    const href = url.href;
    const isManifest = href.endsWith("agent-manifest.json") || href.endsWith("/agents") || href.endsWith("/agents/");
    const siteBase = isManifest
      ? href.replace(/agent-manifest\.json$/, "").replace(/\/?$/, "/")
      : href.replace(/\/[^/]+\/?$/, "/");
    const networkName = isManifest ? "open_handover" : href.split("/").filter(Boolean).pop();
    const bundle = await loadPublishedNetwork(siteBase, networkName);
    $("peer-status").textContent = `Loaded ${bundle.entry.name} from ${bundle.manifestUrl}. Front agent: ${bundle.entry.front_man}. The network is valid and can run in this browser.`;
  } catch (err) {
    $("peer-status").textContent = err.message || String(err);
  }
}

async function boot() {
  try {
    const bundle = await loadOwnNetwork();
    state.bundle = bundle;
    $("network-status").textContent = `Network ${bundle.entry.name} is loaded. Front agent: ${bundle.entry.front_man}.`;
    $("artifact-manifest").href = new URL("./agents/agent-manifest.json", window.location.href).href;
    $("artifact-network").href = new URL("./agents/open_handover.network.json", window.location.href).href;
    $("artifact-links").href = new URL("./agents/links.json", window.location.href).href;
    $("artifact-peer").textContent = new URL("./agents/open_handover", window.location.href).href;
    $("peer-url").placeholder = new URL("./agents/open_handover", window.location.href).href;
    const warmup = await runInquiry(bundle.network, bundle.entry.front_man, "Where is this board, and what is the published network?");
    renderMeta(warmup.results.directory, warmup.results.directory.disclaimer);
    renderPanels({ directory: warmup.results.directory });
  } catch (err) {
    $("network-status").textContent = err.message || String(err);
  }

  $("ask-btn").addEventListener("click", () => ask($("inquiry").value));
  $("inquiry").addEventListener("keydown", (event) => {
    if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      ask($("inquiry").value);
    }
  });
  for (const button of document.querySelectorAll("[data-query]")) {
    button.addEventListener("click", () => {
      $("inquiry").value = button.getAttribute("data-query");
      ask(button.getAttribute("data-query"));
    });
  }
  $("peer-load").addEventListener("click", loadPeer);
}

boot();
