// Keeps the reader's API key off screen in the API reference: the playground opens
// with its Authorization section collapsed, and request examples show the key masked.
// Copy buttons still copy the real key.
(() => {
  const AUTH_SECTION = '[data-testid="api-input-section-Authorization"]';
  const KEY_VALUE = /X-API-Key['"]?\s*(?::|,|\]\s*=)\s*['"]?([^\s'"<•:,=\]][^\s'"]*)/g;
  const MASK = '••••••••';
  const handled = new WeakSet();
  const originals = new WeakMap();

  function collapseAuthorization() {
    for (const section of document.querySelectorAll(AUTH_SECTION)) {
      if (handled.has(section)) continue;
      const toggle = section.querySelector(':scope > [role="button"]');
      const body = toggle && toggle.nextElementSibling;
      if (!body) continue;
      handled.add(section);
      if (getComputedStyle(body).display !== 'none') toggle.click();
    }
  }

  function textNodes(pre) {
    const nodes = [];
    const walker = document.createTreeWalker(pre, NodeFilter.SHOW_TEXT);
    for (let node; (node = walker.nextNode()); ) nodes.push(node);
    return nodes;
  }

  function codeWithKeys() {
    return [...document.querySelectorAll('pre')].filter((pre) => pre.textContent.includes('X-API-Key'));
  }

  function setMasked(node, value) {
    const entry = originals.get(node);
    const original = entry && entry[1] === node.nodeValue ? entry[0] : node.nodeValue;
    node.nodeValue = value;
    originals.set(node, [original, value]);
  }

  function maskKeys() {
    if (!location.pathname.startsWith('/api-reference/')) return;
    for (const pre of codeWithKeys()) {
      const nodes = [];
      let text = '';
      for (const node of textNodes(pre)) {
        nodes.push([node, text.length]);
        text += node.nodeValue;
      }
      const ranges = [...text.matchAll(KEY_VALUE)].map((m) => {
        const end = m.index + m[0].length;
        return [end - m[1].length, end];
      });
      for (const [start, end] of ranges.reverse()) {
        let first = true;
        for (const [node, offset] of nodes) {
          const from = Math.max(start, offset) - offset;
          const to = Math.min(end, offset + node.nodeValue.length) - offset;
          if (from >= to) continue;
          const value = node.nodeValue;
          setMasked(node, value.slice(0, from) + (first ? MASK : '') + value.slice(to));
          first = false;
        }
      }
    }
  }

  // Copy buttons read the visible text: put the key back for the click, and the
  // observer masks it again before the next paint.
  addEventListener(
    'click',
    (event) => {
      if (!event.target.closest || !event.target.closest('button')) return;
      for (const pre of codeWithKeys()) {
        for (const node of textNodes(pre)) {
          const entry = originals.get(node);
          if (entry && entry[1] === node.nodeValue) node.nodeValue = entry[0];
        }
      }
    },
    true,
  );

  let scheduled = false;
  function update() {
    scheduled = false;
    collapseAuthorization();
    maskKeys();
  }

  new MutationObserver(() => {
    if (!scheduled) {
      scheduled = true;
      requestAnimationFrame(update);
    }
  }).observe(document.body, { childList: true, subtree: true, characterData: true });
  update();
})();
