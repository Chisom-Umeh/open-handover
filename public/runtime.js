// Open Handover browser runtime.
// Parses a published agent network, runs a bounded agent loop in the browser,
// and answers from site actions / the handover record by default.
// An optional visitor-supplied router key never leaves the browser except
// toward the router the visitor named.

import { actions, runAction } from "./agents/site-actions.js";

const LIMITS = {
  maxSteps: 8,
  maxDepth: 4,
  maxMs: 8000,
};

export function validateNetwork(network, frontMan) {
  if (!network || typeof network !== "object") {
    throw new Error("The network definition is missing or is not an object.");
  }
  if (!Array.isArray(network.tools) || network.tools.length === 0) {
    throw new Error("The network has no agents.");
  }
  const names = new Set();
  for (const agent of network.tools) {
    if (!agent || typeof agent.name !== "string" || !agent.name.trim()) {
      throw new Error("An agent is missing a name.");
    }
    if (names.has(agent.name)) {
      throw new Error(`Duplicate agent name: ${agent.name}`);
    }
    names.add(agent.name);
    if (!agent.function || !agent.function.description) {
      throw new Error(`${agent.name} is missing a function description.`);
    }
    if (agent.tools && !Array.isArray(agent.tools)) {
      throw new Error(`${agent.name} has an invalid tools list.`);
    }
  }
  for (const agent of network.tools) {
    for (const tool of agent.tools || []) {
      if (typeof tool === "string" && !tool.startsWith("http") && !names.has(tool)) {
        throw new Error(`${agent.name} references unknown agent ${tool}.`);
      }
    }
  }
  if (!names.has(frontMan)) {
    throw new Error(`The front agent ${frontMan} is not in the network.`);
  }
  return true;
}

export function getAgent(network, name) {
  return network.tools.find((agent) => agent.name === name) || null;
}

export async function loadPublishedNetwork(siteBase, networkName) {
  const base = siteBase.endsWith("/") ? siteBase : `${siteBase}/`;
  const manifestUrl = new URL("agent-manifest.json", base);
  const manifestResponse = await fetch(manifestUrl, { credentials: "omit" });
  if (!manifestResponse.ok) {
    throw new Error(`Could not load ${manifestUrl.href}`);
  }
  const manifest = await manifestResponse.json();
  const entry = (manifest.networks || []).find((item) => item.name === networkName);
  if (!entry) {
    throw new Error(`No published network named ${networkName} is listed in the manifest.`);
  }
  const hoconUrl = new URL(entry.hocon, manifestUrl);
  const networkResponse = await fetch(hoconUrl, { credentials: "omit" });
  if (!networkResponse.ok) {
    throw new Error(`Could not load ${hoconUrl.href}`);
  }
  const network = await networkResponse.json();
  validateNetwork(network, entry.front_man);
  return { manifest, entry, network, manifestUrl: manifestUrl.href, networkUrl: hoconUrl.href };
}

function mentions(text, words) {
  const hay = text.toLowerCase();
  return words.some((word) => hay.includes(word));
}

function routeInquiry(inquiry) {
  const text = inquiry || "";
  const wantsFirst = mentions(text, ["first", "priority", "priorit", "check first", "see first", "start with"]);
  const wantsTasks = mentions(text, ["task", "outstanding", "open work", "still open", "to do", "todo"]);
  const wantsFlags = mentions(text, ["flag", "allerg", "observation", "vital", "escalat", "abnormal"]);
  const wantsDirectory = mentions(text, ["directory", "board", "ward", "network", "published", "manifest", "where"]);
  if (wantsFirst) return ["recorded_flags", "outstanding_tasks"];
  const agents = [];
  if (wantsFlags) agents.push("recorded_flags");
  if (wantsTasks) agents.push("outstanding_tasks");
  if (wantsDirectory) agents.push("directory");
  if (agents.length === 0) return ["recorded_flags", "outstanding_tasks", "directory"];
  return agents;
}

function rankForIncoming(flags, tasks) {
  const escalation = flags.filter((flag) => flag.kind === "escalation_note");
  const observations = flags.filter((flag) => flag.kind === "recorded_observation");
  const allergies = flags.filter((flag) => flag.kind === "allergy");
  return { escalation, observations, allergies, tasks };
}

function formatFlag(flag) {
  const who = `${flag.label}, Bed ${flag.bed} (${flag.id})`;
  if (flag.kind === "allergy") return `${who}: allergy — ${flag.note}`;
  if (flag.kind === "escalation_note") return `${who}: escalation note — ${flag.note}`;
  const when = flag.time ? ` at ${flag.time}` : "";
  return `${who}: already-recorded observation${when} — ${flag.note}`;
}

function formatTask(task) {
  const when = task.deadline ? ` Deadline recorded: ${task.deadline}.` : "";
  return `${task.label}, Bed ${task.bed} (${task.id}): ${task.task}${when}`;
}

function composeBrief(inquiry, results) {
  const flags = results.recorded_flags?.flags || [];
  const tasks = results.outstanding_tasks?.tasks || [];
  const directory = results.directory || null;
  const ranked = rankForIncoming(flags, tasks);
  const wantsFirst = mentions(inquiry, ["first", "priority", "priorit", "check first", "see first", "start with"]);
  const onlyTasks = mentions(inquiry, ["task", "outstanding", "open work", "still open"]) && !wantsFirst && !mentions(inquiry, ["flag", "allerg", "observation", "escalat"]);
  const onlyFlags = mentions(inquiry, ["flag", "allerg", "observation", "vital", "escalat"]) && !wantsFirst && !mentions(inquiry, ["task", "outstanding"]);
  const onlyDirectory = mentions(inquiry, ["directory", "board", "ward", "network", "published", "manifest", "where"]) && !wantsFirst && !onlyTasks && !onlyFlags;

  const lines = [];
  lines.push("This brief uses only what the outgoing team recorded. It does not diagnose, and it does not add findings that were not handed over. Every patient in this sample is fictional.");

  if (directory && (onlyDirectory || (!onlyTasks && !onlyFlags))) {
    lines.push(`Board: ${directory.board}, ${directory.ward}, ${directory.hospital}. Handed over at ${directory.shift?.handed_over_at} (${directory.shift?.timezone}).`);
    if (onlyDirectory) {
      lines.push(`Published network: ${directory.published_network}`);
      lines.push(`Manifest: ${directory.manifest}`);
      return lines.join("\n\n");
    }
  }

  if (wantsFirst) {
    const first = [];
    if (ranked.escalation.length) {
      first.push("Check first, because of a recorded escalation note: " + ranked.escalation.map(formatFlag).join(" "));
    }
    if (ranked.observations.length) {
      first.push("Then review already-recorded abnormal observations: " + ranked.observations.map(formatFlag).join(" "));
    }
    if (ranked.allergies.length) {
      first.push("Recorded allergies the incoming team should not miss: " + ranked.allergies.map(formatFlag).join(" "));
    }
    if (ranked.tasks.length) {
      first.push("Open tasks to close: " + ranked.tasks.map(formatTask).join(" "));
    }
    if (!first.length) {
      first.push("Nothing was handed over that would let this network name a first check.");
    }
    lines.push(first.join("\n\n"));
    return lines.join("\n\n");
  }

  if (!onlyTasks) {
    if (flags.length) {
      lines.push("Recorded flags:\n" + flags.map((flag) => "- " + formatFlag(flag)).join("\n"));
    } else if (onlyFlags) {
      lines.push("No allergies, already-recorded observations or escalation notes were handed over.");
    }
  }

  if (!onlyFlags) {
    if (tasks.length) {
      lines.push("Outstanding tasks:\n" + tasks.map((task) => "- " + formatTask(task)).join("\n"));
    } else if (onlyTasks) {
      lines.push("No outstanding tasks were handed over.");
    }
  }

  return lines.join("\n\n");
}

export async function runInquiry(network, frontMan, inquiry, options = {}) {
  const started = Date.now();
  validateNetwork(network, frontMan);
  const question = (inquiry || "").trim();
  if (!question) {
    throw new Error("Ask a question about the handover.");
  }

  const trace = [];
  const add = (agent, detail) => {
    if (Date.now() - started > LIMITS.maxMs) {
      throw new Error("The run stopped because it reached the time limit.");
    }
    if (trace.length >= (network.max_steps || LIMITS.maxSteps)) {
      throw new Error("The run stopped because it reached the step limit.");
    }
    trace.push({ agent, detail, at_ms: Date.now() - started });
  };

  add(frontMan, "Received the question and chose specialist agents.");
  const specialists = routeInquiry(question);
  const results = {};

  for (const name of specialists) {
    if (!getAgent(network, name)) {
      throw new Error(`Specialist ${name} is not in the network.`);
    }
    if (name === "outstanding_tasks") {
      add(name, "Read outstanding tasks from the handover record.");
      results.outstanding_tasks = await runAction("list_outstanding_tasks");
    } else if (name === "recorded_flags") {
      add(name, "Read recorded flags from the handover record.");
      results.recorded_flags = await runAction("list_recorded_flags");
    } else if (name === "directory") {
      add(name, "Read the ward directory and published network location.");
      results.directory = await runAction("get_directory");
    }
  }

  add(frontMan, "Composed a brief from those results only.");
  const brief = composeBrief(question, results);

  return {
    ok: true,
    mode: options.mode || "grounded-record",
    inquiry: question,
    brief,
    results,
    trace,
    used_model: false,
  };
}

export async function loadOwnNetwork() {
  const base = new URL("./agents/", import.meta.url);
  return loadPublishedNetwork(base.href, "open_handover");
}

export { actions };
