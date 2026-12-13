"""Sanity-check the U²-Netp ONNX model without starting the API.

    python verify_model.py
    python verify_model.py --model ../../projects/cutout/model/u2netp.onnx
"""

from __future__ import annotations

import argparse
from pathlib import Path

import numpy as np
import onnxruntime as ort

INPUT_SIZE = 320
DEFAULT_MODEL = Path(__file__).resolve().parents[2] / "projects" / "cutout" / "model" / "u2netp.onnx"


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--model", type=Path, default=DEFAULT_MODEL)
    args = parser.parse_args()

    if not args.model.exists():
        print(f"Model not found: {args.model}")
        return 1

    session = ort.InferenceSession(str(args.model), providers=["CPUExecutionProvider"])
    print(f"model: {args.model} ({args.model.stat().st_size:,} bytes)")
    print("inputs:")
    for item in session.get_inputs():
        print(f"  {item.name}: {item.shape} {item.type}")
    print("outputs:")
    for item in session.get_outputs():
        print(f"  {item.name}: {item.shape} {item.type}")

    tensor = np.random.default_rng(7).normal(0, 1, (1, 3, INPUT_SIZE, INPUT_SIZE)).astype(np.float32)
    output = session.run([session.get_outputs()[0].name], {session.get_inputs()[0].name: tensor})[0]
    print(
        "mask:",
        output.shape,
        "min",
        round(float(output.min()), 4),
        "max",
        round(float(output.max()), 4),
        "mean",
        round(float(output.mean()), 4),
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
