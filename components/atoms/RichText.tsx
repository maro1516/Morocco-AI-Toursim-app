import React from 'react';

/** Renders a small Markdown subset (**bold**, bullets, line breaks, destination links) without raw HTML. */
export const RichText: React.FC<{ text: string; className?: string }> = ({ text, className }) => {
  // **bold**, and [Name](/destinations/<slug>) links to our own destination pages only (MSJ-285).
  const inline = (line: string) =>
    line.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\(\/destinations\/[a-z0-9-]+\))/g).map((part, i) => {
      if (part.startsWith('**') && part.endsWith('**')) return <strong key={i}>{part.slice(2, -2)}</strong>;
      const link = part.match(/^\[([^\]]+)\]\((\/destinations\/[a-z0-9-]+)\)$/);
      return link ? <a key={i} href={link[2]} className="underline underline-offset-2 hover:text-gold-deep">{link[1]}</a> : part;
    });

  const blocks: React.ReactNode[] = [];
  let bullets: string[] = [];
  const flush = () => {
    if (bullets.length) {
      blocks.push(
        <ul key={`ul-${blocks.length}`} className="list-disc ps-5 space-y-1">
          {bullets.map((b, i) => <li key={i}>{inline(b)}</li>)}
        </ul>,
      );
      bullets = [];
    }
  };
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    const bullet = line.match(/^(?:[-*•]|\d+\.)\s+(.*)$/);
    if (bullet) {
      bullets.push(bullet[1]);
      continue;
    }
    flush();
    if (line) blocks.push(<p key={`p-${blocks.length}`}>{inline(line.replace(/^#+\s*/, ''))}</p>);
  }
  flush();
  return <div className={`space-y-2 ${className ?? ''}`}>{blocks}</div>;
};
