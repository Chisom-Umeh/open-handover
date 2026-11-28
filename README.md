# Open Handover

A public, browser-based agentic website for a fictional hospital shift handover. Built for the Open Agentic Web Challenge. This is an operations tool, not a clinical-decision product. Every patient in the sample record is fictional.

Live (free Cloudflare Worker): https://open-handover.pulcher.workers.dev

Author: Chisom Umeh · umehchisom4@gmail.com · https://chisomumeh.pulcher.workers.dev

## Local demo

```
python3 serve.py
```

Then open http://127.0.0.1:8787/

`python3 test_local.py` checks the published JSON artefacts.

## Public artefacts

- `/agents/agent-manifest.json`
- `/agents/open_handover.network.json`
- `/agents/links.json`
- Peer URL: `/agents/open_handover`

The default runtime answers only from the handover record, in the browser, with no hosted model and no key. Optional model settings on the page are unused unless a visitor supplies their own router.

## Deploy

Free workers.dev only. From this folder, with `CLOUDFLARE_API_TOKEN` already in the environment (never print it):

```
npx wrangler deploy
```

The expected URL is https://open-handover.pulcher.workers.dev on the existing `pulcher` workers.dev subdomain.

Source: https://github.com/Chisom-Umeh/open-handover

## License

MIT. See `LICENSE`.

Do not submit the Devpost entry until Chisom has approved the finished video and form.
