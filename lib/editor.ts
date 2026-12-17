import type { Block, Part } from "./memos";

const BLOCK_TAGS = new Set(["H1", "H2", "H3", "H4", "P", "DIV", "UL", "OL"]);

function pushText(out: Part[], text: string, bold: boolean) {
  const last = out[out.length - 1];
  if (bold) {
    if (last && typeof last !== "string") last.bold += text;
    else out.push({ bold: text });
  } else if (typeof last === "string") {
    out[out.length - 1] = last + text;
  } else {
    out.push(text);
  }
}

function isBoldElement(el: HTMLElement) {
  const weight = el.style.fontWeight;
  return (
    el.tagName === "B" ||
    el.tagName === "STRONG" ||
    weight === "bold" ||
    Number(weight) >= 600
  );
}

function collect(node: Node, bold: boolean, out: Part[]) {
  if (node.nodeType === Node.TEXT_NODE) {
    const text = (node.textContent ?? "").replace(/ /g, " ");
    if (text) pushText(out, text, bold);
    return;
  }
  if (!(node instanceof HTMLElement) || node.tagName === "BR") return;
  const nextBold = bold || isBoldElement(node);
  node.childNodes.forEach((child) => collect(child, nextBold, out));
}

function toPlain(parts: Part[]) {
  return parts.map((p) => (typeof p === "string" ? p : p.bold)).join("");
}

function hasText(parts: Part[]) {
  return toPlain(parts).trim() !== "";
}

function isBlockElement(node: Node): node is HTMLElement {
  return node instanceof HTMLElement && BLOCK_TAGS.has(node.tagName);
}

/** 편집 영역(contenteditable)의 내용을 저장용 블록으로 바꾼다 */
export function domToBlocks(root: HTMLElement): Block[] {
  const blocks: Block[] = [];
  let inline: Part[] = [];

  const flush = () => {
    if (hasText(inline)) blocks.push({ type: "p", parts: inline });
    inline = [];
  };

  // 브라우저가 <p> 안에 <ul>을 넣기도 하므로 중첩된 블록은 안쪽까지 들어가 읽는다
  const walk = (parent: Node) => {
    parent.childNodes.forEach((node) => {
      if (!isBlockElement(node)) {
        collect(node, false, inline);
        return;
      }
      flush();
      const tag = node.tagName;
      if (tag === "UL" || tag === "OL") {
        node.querySelectorAll("li").forEach((li) => {
          const parts: Part[] = [];
          li.childNodes.forEach((c) => collect(c, false, parts));
          if (hasText(parts)) blocks.push({ type: "li", parts });
        });
        return;
      }
      if (Array.from(node.children).some(isBlockElement)) {
        walk(node);
        flush();
        return;
      }
      const parts: Part[] = [];
      node.childNodes.forEach((c) => collect(c, false, parts));
      if (!hasText(parts)) return;
      if (tag === "H1" || tag === "H2") {
        blocks.push({ type: "h2", text: toPlain(parts).trim() });
      } else if (tag === "H3" || tag === "H4") {
        blocks.push({ type: "h3", text: toPlain(parts).trim() });
      } else {
        blocks.push({ type: "p", parts });
      }
    });
  };

  walk(root);
  flush();
  return blocks;
}

function escapeHtml(text: string) {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function partsToHtml(parts: Part[]) {
  return parts
    .map((p) =>
      typeof p === "string" ? escapeHtml(p) : `<b>${escapeHtml(p.bold)}</b>`,
    )
    .join("");
}

/** 임시 저장한 블록을 편집 영역에 다시 채울 HTML로 바꾼다 */
export function blocksToHtml(blocks: Block[]): string {
  let html = "";
  let inList = false;
  for (const block of blocks) {
    if (block.type !== "li" && inList) {
      html += "</ul>";
      inList = false;
    }
    switch (block.type) {
      case "h2":
        html += `<h2>${escapeHtml(block.text)}</h2>`;
        break;
      case "h3":
        html += `<h3>${escapeHtml(block.text)}</h3>`;
        break;
      case "p":
        html += `<p>${partsToHtml(block.parts)}</p>`;
        break;
      case "li":
        if (!inList) {
          html += "<ul>";
          inList = true;
        }
        html += `<li>${partsToHtml(block.parts)}</li>`;
    }
  }
  if (inList) html += "</ul>";
  return html;
}
