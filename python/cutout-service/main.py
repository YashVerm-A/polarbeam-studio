"""CutOut — FastAPI background-removal service.

Runs the same U²-Netp ONNX model as the browser demo with onnxruntime on the
CPU. One process, no GPU, no external queue. The model is loaded once at
startup; each request preprocesses, predicts, and composites a PNG in memory.

Run:
    uvicorn main:app --reload

Test:
    curl -F "file=@portrait.jpg" http://localhost:8000/remove -o cutout.png
"""

from __future__ import annotations

import io
import os
from contextlib import asynccontextmanager
from functools import lru_cache
from pathlib import Path

import numpy as np
import onnxruntime as ort
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response
from PIL import Image, ImageChops, ImageOps, UnidentifiedImageError

INPUT_SIZE = 320
MAX_BYTES = 15 * 1024 * 1024
MEAN = np.array([0.485, 0.456, 0.406], dtype=np.float32)
STD = np.array([0.229, 0.224, 0.225], dtype=np.float32)
ALLOWED_TYPES = {"image/jpeg", "image/png", "image/webp"}

Image.MAX_IMAGE_PIXELS = 40_000_000

REPO_ROOT = Path(__file__).resolve().parents[2]
DEFAULT_MODEL = REPO_ROOT / "projects" / "cutout" / "model" / "u2netp.onnx"
MODEL_PATH = Path(os.environ.get("MODEL_PATH", str(DEFAULT_MODEL))).expanduser()


@lru_cache(maxsize=1)
def get_session() -> ort.InferenceSession:
    """Create the ONNX session once, on first use."""
    if not MODEL_PATH.exists():
        raise FileNotFoundError(
            f"Model not found at {MODEL_PATH}. Set MODEL_PATH or see the README."
        )
    options = ort.SessionOptions()
    options.intra_op_num_threads = max(1, min(4, os.cpu_count() or 1))
    options.graph_optimization_level = ort.GraphOptimizationLevel.ORT_ENABLE_ALL
    return ort.InferenceSession(
        str(MODEL_PATH),
        sess_options=options,
        providers=["CPUExecutionProvider"],
    )


@asynccontextmanager
async def lifespan(_: FastAPI):
    get_session()
    yield


app = FastAPI(
    title="CutOut API",
    version="1.0.0",
    description="U²-Netp background removal over HTTP. PNG in, transparent PNG out.",
    lifespan=lifespan,
)

origins = [origin.strip() for origin in os.environ.get("ALLOWED_ORIGINS", "*").split(",") if origin.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins or ["*"],
    allow_methods=["POST", "GET"],
    allow_headers=["*"],
)


def preprocess(image: Image.Image) -> np.ndarray:
    """RGB image → normalized (1, 3, 320, 320) float32 tensor."""
    resized = image.convert("RGB").resize(
        (INPUT_SIZE, INPUT_SIZE), Image.Resampling.LANCZOS
    )
    pixels = np.asarray(resized, dtype=np.float32)
    maximum = float(pixels.max())
    if maximum <= 0:
        maximum = 255.0
    pixels = pixels / maximum
    normalized = (pixels - MEAN) / STD
    return np.transpose(normalized, (2, 0, 1))[None, ...].astype(np.float32)


def predict_mask(image: Image.Image) -> np.ndarray:
    """Return a normalized 2-D saliency mask."""
    session = get_session()
    input_name = session.get_inputs()[0].name
    output_name = session.get_outputs()[0].name
    raw = session.run([output_name], {input_name: preprocess(image)})[0]
    mask = np.squeeze(raw).astype(np.float32)
    low = float(mask.min())
    high = float(mask.max())
    mask = (mask - low) / (high - low if high > low else 1.0)
    return np.clip(mask, 0.0, 1.0)


def apply_mask(image: Image.Image, mask: np.ndarray) -> Image.Image:
    """Multiply the photo's alpha by the predicted mask."""
    rgba = image.convert("RGBA")
    mask_image = Image.fromarray(np.round(mask * 255).astype(np.uint8), mode="L")
    mask_image = mask_image.resize(rgba.size, Image.Resampling.LANCZOS)
    rgba.putalpha(ImageChops.multiply(rgba.getchannel("A"), mask_image))
    return rgba


def decode(data: bytes) -> Image.Image:
    try:
        image = Image.open(io.BytesIO(data))
        image.load()
    except Image.DecompressionBombError as exc:
        raise HTTPException(413, "That image is too large to decode.") from exc
    except UnidentifiedImageError as exc:
        raise HTTPException(415, "Upload a JPEG, PNG, or WebP image.") from exc
    except OSError as exc:
        raise HTTPException(415, "That file could not be read as an image.") from exc
    image = ImageOps.exif_transpose(image)
    return image


@app.get("/")
def index() -> dict:
    return {
        "name": "CutOut API",
        "model": MODEL_PATH.name,
        "endpoints": {"/health": "GET", "/remove": "POST multipart file", "/docs": "GET"},
    }


@app.get("/health")
def health() -> dict:
    if not MODEL_PATH.exists():
        raise HTTPException(503, f"Model not found at {MODEL_PATH}.")
    return {
        "status": "ok",
        "model": MODEL_PATH.name,
        "modelBytes": MODEL_PATH.stat().st_size,
    }


@app.post(
    "/remove",
    response_class=Response,
    responses={
        200: {"content": {"image/png": {}}, "description": "Transparent PNG"},
        413: {"description": "File or decoded image too large"},
        415: {"description": "Unsupported file type"},
    },
)
def remove(file: UploadFile = File(...)) -> Response:
    if file.content_type and file.content_type not in ALLOWED_TYPES:
        raise HTTPException(415, "Upload a JPEG, PNG, or WebP image.")

    data = file.file.read(MAX_BYTES + 1)
    if len(data) > MAX_BYTES:
        raise HTTPException(413, "The image is larger than 15 MB.")
    if not data:
        raise HTTPException(422, "The upload is empty.")

    image = decode(data)
    mask = predict_mask(image)
    cutout = apply_mask(image, mask)

    buffer = io.BytesIO()
    cutout.save(buffer, format="PNG", optimize=True)
    return Response(
        content=buffer.getvalue(),
        media_type="image/png",
        headers={
            "Cache-Control": "no-store",
            "X-Model": "u2netp",
            "X-Width": str(cutout.width),
            "X-Height": str(cutout.height),
        },
    )
