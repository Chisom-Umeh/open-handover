#!/usr/bin/env python3
"""Validate published artefacts and a few grounded answers against the record."""
import json
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parent / "public" / "agents"


def load(name):
    return json.loads((ROOT / name).read_text())


def fail(msg):
    print("FAIL:", msg)
    sys.exit(1)


def main():
    manifest = load("agent-manifest.json")
    network = load("open_handover.network.json")
    links = load("links.json")
    record = load("handover.json")

    entry = next((n for n in manifest["networks"] if n["name"] == "open_handover"), None)
    if not entry:
        fail("manifest is missing open_handover")
    if entry["front_man"] != "duty_brief":
        fail("front_man should be duty_brief")
    names = {t["name"] for t in network["tools"]}
    if names != {"duty_brief", "outstanding_tasks", "recorded_flags", "directory"}:
        fail(f"unexpected agents: {names}")
    if "duty_brief" not in names:
        fail("no front agent")
    for agent in network["tools"]:
        for tool in agent.get("tools") or []:
            if isinstance(tool, str) and not tool.startswith("http") and tool not in names:
                fail(f"{agent['name']} references missing {tool}")
    if "open_handover" not in links["networks"]:
        fail("links.json missing open_handover")
    labels = " ".join(p["label"] + p["id"] for p in record["patients"])
    if "fictional" not in labels.lower() or "fictional" not in record["disclaimer"].lower():
        fail("sample patients are not clearly marked fictional")
    # no obviously real national IDs / phones
    blob = json.dumps(record)
    if any(s in blob for s in ["+234", "NIN", "080"]):
        fail("record looks like it may contain a real contact number")

    flags = []
    tasks = []
    for p in record["patients"]:
        tasks.extend(p["outstanding_tasks"])
        flags.extend(p["escalation_notes"])
    if not flags:
        fail("expected at least one escalation note for the 'check first' demo")
    if len(tasks) < 2:
        fail("expected open tasks")
    print("PASS: artefacts and fictional sample record look consistent")


if __name__ == "__main__":
    main()
