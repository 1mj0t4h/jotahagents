import { Fragment } from "react";

/** Minimal, safe rendering: fenced code blocks, headings, bold and inline code. */
export function Markdown({ text }: { text: string }) {
  const parts = text.split(/```[^\n]*\n([\s\S]*?)```/g);
  return (
    <div className="md">
      {parts.map((part, i) =>
        i % 2 === 1 ? (
          <pre key={i}>
            <code>{part}</code>
          </pre>
        ) : (
          <Fragment key={i}>{renderBlocks(part)}</Fragment>
        ),
      )}
    </div>
  );
}

function renderBlocks(text: string) {
  return text
    .split(/\n{2,}/)
    .filter((b) => b.trim())
    .map((block, i) => {
      const h = block.match(/^(#{1,4})\s+(.*)$/);
      if (h && !block.includes("\n")) return <p key={i} className="md-h">{inline(h[2])}</p>;
      return <p key={i}>{inline(block)}</p>;
    });
}

function inline(text: string) {
  return text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).map((t, i) => {
    if (t.startsWith("**") && t.endsWith("**")) return <strong key={i}>{t.slice(2, -2)}</strong>;
    if (t.startsWith("`") && t.endsWith("`")) return <code key={i}>{t.slice(1, -1)}</code>;
    return <Fragment key={i}>{t}</Fragment>;
  });
}
