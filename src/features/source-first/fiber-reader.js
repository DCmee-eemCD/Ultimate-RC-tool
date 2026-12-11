// Exact React fiber message matching for original text recovery.
// Only reads the exact assistant message owning this canvas, never beforeContent or hints.

export const CONT_SEL = '.chat-messages [data-testid="chat-canvas-container"]';

export function containers() {
  return [...document.querySelectorAll(CONT_SEL)];
}

export function urlOfContainer(cont) {
  try {
    const k = Object.keys(cont).find(x => x.startsWith('__reactFiber$'));
    let f = k && cont[k];
    for (let i = 0; f && i < 40; i++, f = f.return) {
      const c = f.memoizedProps && f.memoizedProps.canvas;
      if (!c) continue;
      const first = Array.isArray(c) ? c[0] : c;
      if (first && first.url) return first.url;
    }
  } catch (e) {}
  return null;
}

export function texCandidates(cont) {
  try {
    const key = Object.keys(cont).find(k => k.startsWith('__reactFiber$'));
    let f = key && cont[key];
    let canvas = null;
    for (let lvl = 0; f && lvl < 20; lvl++, f = f.return) {
      const props = f.memoizedProps;
      if (!canvas && props?.canvas) {
        const cs = Array.isArray(props.canvas) ? props.canvas : [props.canvas];
        if (cs.length !== 1) return [];
        canvas = cs[0];
      }
      if (!canvas || !Array.isArray(props?.messages)) continue;
      if (props.messages.length > 2000) return [];
      const matches = props.messages.filter(m => {
        const c = m?.metadata?.canvas;
        return m?.role === 'assistant' && c && !Array.isArray(c) &&
          (c === canvas || (canvas.object_key && c.object_key === canvas.object_key));
      });
      if (matches.length !== 1) return [];
      const text = matches[0].content;
      return typeof text === 'string' && text.trim() && text.length <= 200000
        ? [{path: 'L' + lvl + '.messages[matched].content', lvl, text}] : [];
    }
  } catch (_) {}
  return [];
}

export function latexSourceOf(cont) {
  return texCandidates(cont)[0]?.text.trim() || null;
}

export function originalResult(url, {sourceFirst, getContainers = containers, getUrlOf = urlOfContainer} = {}) {
  if (!sourceFirst) return null;
  const matches = getContainers().filter(c => getUrlOf(c) === url);
  if (matches.length !== 1) return null;
  const text = latexSourceOf(matches[0]);
  return text ? {text, segments: [{type: 'text', text}], original: true} : null;
}
