# CutOut API

FastAPI + onnxruntime wrapper around the same **U²-Netp** model used by the
[browser demo](../../projects/cutout/). No GPU required.

The service keeps nothing on disk: the upload is read into memory, decoded,
segmented, composited, and returned as a transparent PNG.

## Run locally

From this directory, with the repository checked out:

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --reload
```

By default the service loads the model from
`projects/cutout/model/u2netp.onnx` at the repo root. Override it with
`MODEL_PATH`:

```bash
MODEL_PATH=/absolute/path/u2netp.onnx uvicorn main:app
```

Open <http://localhost:8000/docs> for the generated API docs.

## Test it

```bash
curl -F "file=@../../projects/cutout/assets/sample-portrait.jpg" \
  http://localhost:8000/remove -o /tmp/cutout.png
```

Or run the tests:

```bash
pip install -r requirements-dev.txt
pytest -q
```

The test suite checks health, rejects a text upload and an empty upload, then
segments the sample portrait and asserts that the PNG has real transparency.

You can inspect the model contract without the API:

```bash
python verify_model.py
```

## Endpoints

| Method | Path      | Result                                                 |
| ------ | --------- | ------------------------------------------------------ |
| `GET`  | `/health` | JSON status, model name, model size                    |
| `POST` | `/remove` | `multipart/form-data` with `file`; returns `image/png` |
| `GET`  | `/docs`   | Swagger UI                                             |

Limits: 15 MB upload, 40 megapixels decoded, JPEG/PNG/WebP only. Error codes:
`413` too large, `415` unsupported or corrupt, `422` empty upload.

The API keeps the source dimensions, up to the pixel limit. The browser demo
caps output at 2600 px on the longest edge to protect tab memory; the service
does not.

## Docker

Build from the repository root so the model can be copied in:

```bash
docker build -f python/cutout-service/Dockerfile -t cutout-api .
docker run --rm -p 8000:8000 cutout-api
```

## Production notes

- **Model loading:** the ONNX session is created once in the FastAPI lifespan.
  Keep one worker per container; scale horizontally rather than loading the
  model in every worker if memory matters.
- **CPU:** onnxruntime is single-process here. A 1200 px portrait takes roughly
  1–2 seconds on an Apple-silicon laptop, more on a small shared vCPU. Measure
  on the host you deploy to.
- **Auth and rate limits:** this example is intentionally open. Put it behind
  your gateway, add an API key or signed uploads, and set a per-IP limit before
  exposing it publicly.
- **CORS:** `ALLOWED_ORIGINS` defaults to `*` for local experimentation. Set it
  to your real site origin in production, e.g.
  `ALLOWED_ORIGINS=https://polarbeam.dev`.
- **Never trust the content type alone.** The service decodes with Pillow and
  enforces a pixel limit. Keep Pillow and onnxruntime patched.
- **Storage:** no uploads are retained. If you add logging, don't log image
  bytes or filenames that contain personal data.
- **Bigger models:** U²-Netp is the small model. For finer hair and product
  edges, swap in `u2net` or `isnet-general-use`; the preprocessing contract is
  the same, but inference gets slower.

## Model provenance

`projects/cutout/model/u2netp.onnx` is the 4.4 MB U²-Netp ONNX model from the
[rembg](https://github.com/danielgatis/rembg) release, originally by Xuebin Qin
et al. (U²-Net, Apache-2.0). SHA-256
`309c8469258dda742793dce0ebea8e6dd393174f89934733ecc8b14c76f4ddd8`.

## Related

- [Browser demo](../../projects/cutout/) — the same model in WebAssembly.
- [Model notes](../../projects/cutout/model/README.md).
- [Polarbeam Studio](../../) — portfolio hub.
