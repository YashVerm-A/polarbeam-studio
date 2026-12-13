from __future__ import annotations

import io
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from PIL import Image

from main import app

SAMPLE = Path(__file__).resolve().parents[2] / "projects" / "cutout" / "assets" / "sample-portrait.jpg"


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as test_client:
        yield test_client


def test_health(client):
    response = client.get("/health")
    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "ok"
    assert body["model"] == "u2netp.onnx"
    assert body["modelBytes"] > 4_000_000


def test_rejects_text_upload(client):
    response = client.post(
        "/remove",
        files={"file": ("notes.txt", b"not an image", "text/plain")},
    )
    assert response.status_code == 415


def test_rejects_empty_upload(client):
    response = client.post(
        "/remove",
        files={"file": ("empty.png", b"", "image/png")},
    )
    assert response.status_code == 422


def test_removes_background(client):
    data = SAMPLE.read_bytes()
    response = client.post(
        "/remove",
        files={"file": ("portrait.jpg", data, "image/jpeg")},
    )
    assert response.status_code == 200
    assert response.headers["content-type"] == "image/png"
    assert response.headers["x-model"] == "u2netp"

    result = Image.open(io.BytesIO(response.content))
    assert result.mode == "RGBA"
    assert result.size == (1200, 1057)
    alpha = result.getchannel("A")
    low, high = alpha.getextrema()
    assert low == 0
    assert high == 255
