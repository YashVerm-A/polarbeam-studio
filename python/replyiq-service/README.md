# ReplyIQ service

A small FastAPI wrapper around Gemini that keeps the API key on the server. The static ReplyIQ demo runs entirely in the browser, so this folder is the production reference: same request, same reply shape, no key in the page.

## Run it

```bash
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
export GEMINI_API_KEY="your-key-here"
uvicorn main:app --reload --port 8787
```

Check it:

```bash
curl http://localhost:8787/health
```

## Request

```bash
curl -X POST http://localhost:8787/api/reply \
  -H "Content-Type: application/json" \
  -d '{
    "review": "The coffee was lovely but we waited nearly 25 minutes for food.",
    "rating": 4,
    "business_type": "Café or restaurant",
    "business_name": "Marigold Café",
    "tones": ["Warm", "Professional", "Brief"]
  }'
```

Response:

```json
{
  "replies": [
    { "tone": "Warm", "text": "…" },
    { "tone": "Professional", "text": "…" },
    { "tone": "Brief", "text": "…" }
  ],
  "model": "gemini-3.8-flash"
}
```

## Notes

- **Key handling.** `GEMINI_API_KEY` is read from the environment on every request. It never enters the response, the logs, or the static page.
- **Contract.** `tones` controls order and count. The handler maps Gemini's JSON back onto your requested tones and fails loudly if a draft is missing.
- **Timeouts.** 25 seconds, then a 504. The demo's offline engine is the fallback; a production client should do the same.
- **CORS.** Only the listed origins can call it. Change `allow_origins` to your real domain before deploying.
- **Model.** Override with `GEMINI_MODEL` if your key uses a different model. The default matches the demo.
- **Cost.** This calls a paid-ish API with your key; keep quotas on the key. The static demo itself costs nothing.

Deploy options that stay cheap: Fly.io shared instance, Railway hobby, or a single Lambda behind API Gateway. For a real client, put auth and rate limiting in front — this example is intentionally minimal.
