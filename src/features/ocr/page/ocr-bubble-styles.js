// Page-level CSS for OCR text boxes, question boxes, selectable tables, and SVG toolbar.
export const OCR_BUBBLE_CSS = `
            [data-rc-hidden="1"] { display:none !important; }
            .rc-ocr-text { width:100%; box-sizing:border-box; }
            .rc-ocr-body { white-space:pre-wrap; word-break:break-word; line-height:1.65; padding:12px 16px; }
            .rc-seg-text { white-space:pre-wrap; word-break:break-word; }
            .rc-qbox { background:#fff !important; color:#1f2937 !important; border:1px solid #d5d8dd; border-radius:16px; padding:16px 20px 17px; margin:14px 0 12px; box-shadow:0 1px 3px rgba(15,23,42,.07); }
            .rc-qlab { font-size:.8em; color:#6b7280 !important; margin-bottom:12px; line-height:1.2; }
            .rc-qbody { white-space:pre-wrap; word-break:break-word; font-weight:500; line-height:1.55; }
            .rc-ocr-table-wrap { max-width:100%; overflow:auto; margin:10px 0; white-space:normal; background:#fff !important; color:#1f2937 !important; }
            .rc-ocr-table-wrap:focus-visible { outline:2px solid currentColor; outline-offset:2px; }
            html body .rc-ocr-table { width:100%; table-layout:fixed; border-collapse:collapse; border-spacing:0; color:#1f2937 !important; background:#fff !important; font-family:inherit; font-size:1rem; line-height:1.5; }
            html body .rc-ocr-table :is(thead,tbody,tr) { background:#fff !important; color:#1f2937 !important; }
            html body .rc-ocr-table th, html body .rc-ocr-table td { border:1px solid #9ca3af !important; padding:9px 10px; text-align:start; vertical-align:top; white-space:pre-wrap; overflow-wrap:anywhere; background:#fff !important; color:#1f2937 !important; font-weight:400; box-shadow:none !important; }
            html body .rc-ocr-table th { font-weight:700; background:#e5e7eb !important; }
            .rc-ocr-fig { display:block; max-width:100%; height:auto; margin:8px 0; border-radius:8px; background:#fff; }
            .rc-ocr-bar { display:flex; align-items:center; justify-content:flex-start; flex-wrap:wrap; gap:6px; margin:8px 12px 0; padding:6px 0 8px; border-top:1px solid color-mix(in srgb,currentColor 12%,transparent); }
            .rc-ocr-bar button { display:inline-flex !important; align-items:center; gap:8px; border:0 !important; background:transparent !important; color:inherit !important; box-shadow:none !important; border-radius:10px; padding:10px 16px; font:500 14px/1.4 system-ui !important; cursor:pointer; opacity:.75; transition:background .15s,opacity .15s; }
            .rc-ocr-bar button svg { flex:none; stroke:currentColor !important; fill:none !important; }
            .rc-ocr-bar button:hover { opacity:1; background:color-mix(in srgb,currentColor 14%,transparent) !important; }
            .rc-ocr-bar button:focus-visible { outline:2px solid currentColor; outline-offset:2px; }
            .rc-fidelity-note { flex-basis:100%; font-size:11px; opacity:.7; }`;
