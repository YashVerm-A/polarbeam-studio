# U²-Netp model

`u2netp.onnx` is the small U²-Netp salient-object-detection model used by the
CutOut demo. It runs in the browser through ONNX Runtime Web and in the
[FastAPI service](../../../python/cutout-service/) through onnxruntime.

|              |                                                                                                   |
| ------------ | ------------------------------------------------------------------------------------------------- |
| File         | `u2netp.onnx`                                                                                     |
| Size         | 4,574,861 bytes                                                                                   |
| SHA-256      | `309c8469258dda742793dce0ebea8e6dd393174f89934733ecc8b14c76f4ddd8`                                |
| Input        | `input.1`, float32, `1 × 3 × 320 × 320`                                                           |
| First output | `1959`, float32, `1 × 1 × 320 × 320` (fused saliency mask)                                        |
| Source       | [rembg v0.0.0 release](https://github.com/danielgatis/rembg/releases/download/v0.0.0/u2netp.onnx) |
| Upstream     | [U²-Net](https://github.com/xuebinqin/U-2-Net) by Xuebin Qin                                      |
| License      | Apache-2.0                                                                                        |

The model predicts a saliency mask. The demo normalizes the mask with its own
min/max, resizes it to the photo, and multiplies the photo's alpha channel.
There is no training code here and no inference service dependency — the same
file is the whole model.

If you replace the model:

1. Keep the 320 × 320 input contract, or update `INPUT_SIZE` in
   `projects/cutout/app.js` and `python/cutout-service/main.py`.
2. Check the first output is the fused mask.
3. Update the file size, hash, and browser download note.
4. Run `python verify_model.py` and the API tests before publishing.

The model is not a product-quality segmentation model for every edge case. Hair,
motion blur, and very low-contrast backgrounds will show artifacts. Larger
U²-Net or IS-Net variants produce cleaner edges at a higher compute cost.
