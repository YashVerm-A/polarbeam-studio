"""PixelPress image processor.

S3 sends an ObjectCreated event for uploads/ keys. This function downloads the
original, fixes orientation, resizes the longest edge, strips metadata by
re-encoding, and writes the result to a private output bucket that CloudFront
serves. No servers, no database, no NAT gateway.
"""

from __future__ import annotations

import io
import logging
import os
import urllib.parse

import boto3
from PIL import Image, ImageOps, UnidentifiedImageError

LOG = logging.getLogger()
LOG.setLevel(os.environ.get("LOG_LEVEL", "INFO"))

S3 = boto3.client("s3")

OUTPUT_BUCKET = os.environ["OUTPUT_BUCKET"]
OUTPUT_PREFIX = os.environ.get("OUTPUT_PREFIX", "optimized/").strip("/") + "/"
MAX_EDGE = int(os.environ.get("MAX_EDGE", "2000"))
QUALITY = int(os.environ.get("QUALITY", "80"))
OUTPUT_FORMAT = os.environ.get("OUTPUT_FORMAT", "webp").lower()
MAX_INPUT_BYTES = int(os.environ.get("MAX_INPUT_BYTES", str(40 * 1024 * 1024)))

ALLOWED_CONTENT_TYPES = {"image/jpeg", "image/png", "image/webp"}
ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}

Image.MAX_IMAGE_PIXELS = 64_000_000


def _target_key(source_key: str) -> str:
    """Keep the folder shape, swap the extension, prefix the output."""
    relative = source_key
    if relative.startswith("uploads/"):
        relative = relative[len("uploads/"):]
    stem = os.path.splitext(relative)[0]
    extension = "jpg" if OUTPUT_FORMAT in ("jpeg", "jpg") else OUTPUT_FORMAT
    return f"{OUTPUT_PREFIX}{stem}.{extension}"


def _flatten_on_white(image: Image.Image) -> Image.Image:
    background = Image.new("RGB", image.size, (255, 255, 255))
    if image.mode == "RGBA":
        background.paste(image, mask=image.getchannel("A"))
    else:
        background.paste(image.convert("RGB"))
    return background


def optimize(data: bytes) -> tuple[bytes, str]:
    """Return optimized bytes and the content type to store them with."""
    with Image.open(io.BytesIO(data)) as opened:
        image = ImageOps.exif_transpose(opened)

        has_alpha = image.mode in ("RGBA", "LA") or (
            image.mode == "P" and "transparency" in image.info
        )
        image = image.convert("RGBA" if has_alpha else "RGB")

        if MAX_EDGE > 0 and max(image.size) > MAX_EDGE:
            image.thumbnail((MAX_EDGE, MAX_EDGE), Image.Resampling.LANCZOS)

        buffer = io.BytesIO()
        if OUTPUT_FORMAT in ("jpeg", "jpg"):
            if image.mode == "RGBA":
                image = _flatten_on_white(image)
            image.save(
                buffer,
                format="JPEG",
                quality=QUALITY,
                optimize=True,
                progressive=True,
            )
            return buffer.getvalue(), "image/jpeg"

        image.save(buffer, format="WEBP", quality=QUALITY, method=6)
        return buffer.getvalue(), "image/webp"


def handler(event, context):  # noqa: ANN001 - Lambda entry point
    processed: list[dict] = []
    skipped: list[dict] = []

    for record in event.get("Records", []):
        try:
            bucket = record["s3"]["bucket"]["name"]
            key = urllib.parse.unquote_plus(record["s3"]["object"]["key"])
        except (KeyError, TypeError):
            LOG.warning("Ignoring malformed record: %s", record)
            continue

        if not key or key.endswith("/"):
            continue

        extension = os.path.splitext(key)[1].lower()
        try:
            head = S3.head_object(Bucket=bucket, Key=key)
            content_type = head.get("ContentType", "").split(";")[0].strip().lower()
            size = int(head.get("ContentLength", 0))

            if content_type not in ALLOWED_CONTENT_TYPES and extension not in ALLOWED_EXTENSIONS:
                skipped.append({"key": key, "reason": f"unsupported type: {content_type or extension}"})
                continue
            if size > MAX_INPUT_BYTES:
                skipped.append({"key": key, "reason": f"too large: {size} bytes"})
                continue

            original = S3.get_object(Bucket=bucket, Key=key)["Body"].read()
            optimized, output_type = optimize(original)
            target = _target_key(key)

            S3.put_object(
                Bucket=OUTPUT_BUCKET,
                Key=target,
                Body=optimized,
                ContentType=output_type,
                CacheControl="public, max-age=31536000, immutable",
            )

            processed.append(
                {
                    "source": key,
                    "target": target,
                    "sourceBytes": len(original),
                    "outputBytes": len(optimized),
                    "savedPercent": round(100 - (len(optimized) / len(original) * 100)),
                }
            )
            LOG.info(
                "Optimized %s -> %s (%d -> %d bytes)",
                key,
                target,
                len(original),
                len(optimized),
            )
        except UnidentifiedImageError:
            skipped.append({"key": key, "reason": "not a decodable image"})
            LOG.warning("Skipping undecodable image %s", key)
        except Image.DecompressionBombError:
            skipped.append({"key": key, "reason": "image exceeds the pixel limit"})
            LOG.warning("Skipping enormous image %s", key)
        except Exception:  # noqa: BLE001 - one bad image should not stop the batch
            LOG.exception("Failed to process %s", key)
            skipped.append({"key": key, "reason": "processing error"})

    LOG.info("Processed %d, skipped %d", len(processed), len(skipped))
    return {"processed": processed, "skipped": skipped, "requestId": context.aws_request_id}
