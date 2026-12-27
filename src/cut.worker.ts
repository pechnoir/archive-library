// Erkennt das Kleidungsstück im Foto (U²-Net-P, Apache 2.0). Läuft komplett auf dem Gerät, nichts wird hochgeladen.
import * as ort from 'onnxruntime-web/wasm';

ort.env.wasm.numThreads = 1;
let session: Promise<ort.InferenceSession> | null = null;
self.onmessage = async ({ data: { id, input, model } }: MessageEvent<{ id: number; input: Float32Array; model: string }>) => {
  try {
    session ??= ort.InferenceSession.create(model);
    session.catch(() => { session = null; });
    const s = await session;
    const out = await s.run({ [s.inputNames[0]]: new ort.Tensor('float32', input, [1, 3, 320, 320]) });
    const mask = Float32Array.from(out[s.outputNames[0]].data as Float32Array);
    postMessage({ id, mask }, { transfer: [mask.buffer] });
  } catch (e) { postMessage({ id, error: String(e) }); }
};
