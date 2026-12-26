// A worker has no document. The drawing code only ever asks it for canvases, so hand out the kind a worker can have.
const g = globalThis as unknown as { document?: unknown }
if (!g.document) g.document = { createElement: () => new OffscreenCanvas(1, 1) }
export {}
