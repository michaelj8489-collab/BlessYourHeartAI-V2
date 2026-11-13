/**
 * Small, safe presentation formatter for screened assistant replies.
 * Never parses HTML, creates links, or modifies the original speech/history text.
 * Every untrusted character is inserted using textContent/createTextNode.
 */
const INLINE = /(\*\*[^*\n]+\*\*|\*[^*\n]+\*)/g;

function appendInline(doc, parent, text) {
 for (const part of String(text).split(INLINE)) {
  if (!part) continue;
  const strong = part.startsWith('**') && part.endsWith('**') && part.length > 4;
  const emphasis = !strong && part.startsWith('*') && part.endsWith('*') && part.length > 2;
  if (strong || emphasis) {
   const node = doc.createElement(strong ? 'strong' : 'em');
   node.textContent = part.slice(strong ? 2 : 1, strong ? -2 : -1);
   parent.appendChild(node);
  } else parent.appendChild(doc.createTextNode(part));
 }
}

export function renderReplyText(parent, source) {
 const doc = parent?.ownerDocument;
 if (!doc?.createElement || !doc?.createTextNode) throw new TypeError('DOM container required');
 const lines = String(source ?? '').replace(/\r\n?/g, '\n').split('\n');
 let current = null, kind = '';
 for (const line of lines) {
  if (!line.trim()) { current = null; kind = ''; continue; }
  const item = /^\s*(?:([-*])|(\d+)\.)\s+(.+)$/.exec(line);
  if (item) {
   const nextKind = item[2] ? 'ol' : 'ul';
   if (kind !== nextKind) {
    current = doc.createElement(nextKind);
    parent.appendChild(current);
    kind = nextKind;
   }
   const li = doc.createElement('li');
   appendInline(doc, li, item[3]);
   current.appendChild(li);
   continue;
  }
  const heading = /^\s*#{1,3}\s+(.+)$/.exec(line);
  if (heading) {
   const h = doc.createElement('h3');
   appendInline(doc, h, heading[1]);
   parent.appendChild(h);
   current = null; kind = '';
   continue;
  }
  if (kind !== 'p') {
   current = doc.createElement('p');
   parent.appendChild(current);
   kind = 'p';
  } else current.appendChild(doc.createTextNode('\n'));
  appendInline(doc, current, line);
 }
}
