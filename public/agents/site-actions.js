// Read-only site actions for Open Handover.
// All patients in the handover record are fictional.

const RECORD_URL = new URL("./handover.json", import.meta.url);

let cachedRecord = null;

async function loadRecord() {
  if (cachedRecord) return cachedRecord;
  const response = await fetch(RECORD_URL, { credentials: "omit" });
  if (!response.ok) {
    throw new Error("The handover record could not be loaded.");
  }
  cachedRecord = await response.json();
  return cachedRecord;
}

function patientRef(patient) {
  return {
    id: patient.id,
    label: patient.label,
    bed: patient.bed,
  };
}

export const actions = [
  {
    name: "get_handover",
    purpose: "Return the full fictional handover record used by this site.",
    effect: "read",
    parameters: { type: "object", properties: {}, additionalProperties: false },
    async handler() {
      return { ok: true, record: await loadRecord() };
    },
  },
  {
    name: "list_outstanding_tasks",
    purpose: "List open tasks exactly as the outgoing team recorded them.",
    effect: "read",
    parameters: { type: "object", properties: {}, additionalProperties: false },
    async handler() {
      const record = await loadRecord();
      const tasks = [];
      for (const patient of record.patients) {
        for (const item of patient.outstanding_tasks || []) {
          tasks.push({
            ...patientRef(patient),
            task: item.task,
            deadline: item.deadline || null,
            status: item.status || "open",
          });
        }
      }
      return { ok: true, count: tasks.length, tasks };
    },
  },
  {
    name: "list_recorded_flags",
    purpose: "List allergies, already-recorded observations and escalation notes from the handover.",
    effect: "read",
    parameters: { type: "object", properties: {}, additionalProperties: false },
    async handler() {
      const record = await loadRecord();
      const flags = [];
      for (const patient of record.patients) {
        for (const allergy of patient.allergies || []) {
          flags.push({
            ...patientRef(patient),
            kind: "allergy",
            note: allergy,
          });
        }
        for (const observation of patient.recorded_observations || []) {
          flags.push({
            ...patientRef(patient),
            kind: "recorded_observation",
            time: observation.time || null,
            note: observation.note,
          });
        }
        for (const note of patient.escalation_notes || []) {
          flags.push({
            ...patientRef(patient),
            kind: "escalation_note",
            note,
          });
        }
      }
      return { ok: true, count: flags.length, flags };
    },
  },
  {
    name: "get_directory",
    purpose: "Return the ward board label and the published network location.",
    effect: "read",
    parameters: { type: "object", properties: {}, additionalProperties: false },
    async handler() {
      const record = await loadRecord();
      const origin = globalThis.location ? globalThis.location.origin : "";
      return {
        ok: true,
        hospital: record.hospital,
        ward: record.ward,
        board: record.board,
        shift: record.shift,
        disclaimer: record.disclaimer,
        published_network: origin ? `${origin}/agents/open_handover` : "./open_handover",
        manifest: origin ? `${origin}/agents/agent-manifest.json` : "./agent-manifest.json",
        network_definition: origin ? `${origin}/agents/open_handover.network.json` : "./open_handover.network.json",
      };
    },
  },
];

export function getAction(name) {
  return actions.find((action) => action.name === name) || null;
}

export async function runAction(name, args = {}) {
  const action = getAction(name);
  if (!action) {
    return { ok: false, reason: `No site action named ${name} is registered.` };
  }
  if (action.effect !== "read") {
    return { ok: false, reason: "Only read actions are available on this site." };
  }
  return action.handler(args);
}
