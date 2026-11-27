# Open Agentic Web Challenge — starter plan

Status: rules, form draft, demo script, architecture note and a starter network file are ready. No Devpost registration, no public repo, and no deployment this turn.

## The project

**Open Handover**: a public, open-source agentic website for hospital and PHC shift handovers. It reuses the problem behind the Codegeist Duty Brief app and the low-bandwidth thinking behind Lazarus Teletext, but it is a new, web-native build that conforms to the official MVP specification:

- https://github.com/cognizant-ai-labs/agentic-web
- https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/worldwide_agentic_web_mvp_spec.md

Required public pieces: a conforming agent-network `.json` (starter file in this folder), a browser runtime, and an interface. Optional: visitor-configured keys, and peer calls to other agentic sites.

This is an operations tool, not a diagnostic product.

## Order of work

1. Build a local conforming site against the official reference runtime and spec (free tools only). Start from `agent-network.draft.json` in this folder, and add a simple interface for a sample ward handover.
2. Add CORS-enabled publication files (manifest, resolved network, peer policy) as the spec requires.
3. Test in a normal browser. Keep sample data fictional. No real patient information, ever.
4. He reviews the working demo and the Devpost text.
5. He records the lines in demo-script.md as a voice-over on a screen recording. No generated voice. He does not need to appear on camera.
6. After his OK: publish the source as a public repo under his GitHub account, deploy the site on a free Cloudflare Workers route or similar free hosting he already uses, and upload the video to YouTube as public.
7. After his OK: register on Devpost with umehchisom4@gmail.com, fill the form, and **stop for a final OK before submit**.

Deadline: **Monday 11 January 2027, 5:00 p.m. Africa/Lagos**. This is the tightest *build* deadline among the seven. A working demo should exist by early January so he has time to record.

## What is needed from him

- Approval of the project idea and the written description.
- Review of the working demo before it goes public.
- Recording of the demo lines in his own voice (see demo-script.md).
- Authorisation to publish a repo, deploy a public URL, upload the YouTube video, register on Devpost, and later submit.
- If a sign-in or captcha is required at YouTube, Devpost or Cloudflare, his help at that step.

## What this folder already has

- rules-summary.md
- form-draft.md
- demo-script.md (exact lines to record)
- starter-plan.md
- agent-network.draft.json
