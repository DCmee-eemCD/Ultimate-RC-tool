// Entrypoint for extension/ocr-core.js (active offscreen OCR pipeline).
import {createOcrPipeline} from './ocr-pipeline.js';

globalThis.RCOcrReady = (async function () {
  await RC.ready;
  const kernels = await RCWasm.ready;
  RC.pixelBackend = kernels ? 'rust' : 'javascript';

  const {ocrPipeline} = createOcrPipeline({
    getKernels: () => kernels,
    extractOcrTables: typeof extractOcrTables === 'function' ? extractOcrTables : null,
    protectGlyphs: typeof protectGlyphs === 'function' ? protectGlyphs : null,
    coreFidelity: true,
  });

  return {ocrPipeline, backend: RC.pixelBackend};
})();
