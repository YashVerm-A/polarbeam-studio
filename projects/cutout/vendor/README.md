# ONNX Runtime Web vendor files

The CutOut page vendors the runtime so the demo has no CDN dependency at run
time. Versions are pinned; the `.wasm` and `.mjs` files must come from the same
build as the JavaScript.

| File | Size | SHA-256 |
|---|---|---|
| `ort.min.js` | 446,284 bytes | `be6e560b64c03c99252eedc0e1989e9e51e44d9f191e7655c9bf011bf9f576c8` |
| `ort-wasm-simd-threaded.wasm` | 11,246,032 bytes | `207d02be4591c156b0a98f024f3d58005b5b04c92274d759fb390338c63559ea` |
| `ort-wasm-simd-threaded.mjs` | 24,618 bytes | `745eb7c0ce6f18a6aa521971b2877babc7ffb27eecb58ab3bc6e5ef4692672e8` |

Source: npm package [`onnxruntime-web@1.20.1`](https://www.npmjs.com/package/onnxruntime-web/v/1.20.1),
served by jsDelivr. ONNX Runtime is MIT-licensed; see the upstream repository
for the full license and notices.

`app.js` sets:

```js
ort.env.wasm.wasmPaths = new URL('vendor/', location.href).href;
ort.env.wasm.numThreads = 1;
```

Single-threaded wasm is intentional: GitHub Pages does not send the
cross-origin-isolation headers that multi-threaded wasm needs. The model still
runs in about a second for a 1200 px photo on a laptop.

To upgrade, download all three files from the same version, update the table,
and retest the demo and the Python service independently.
