export function parseInline(text) {
  return text.split(/(`[^`]+`)/).map((part, i) =>
    part.startsWith('`') && part.endsWith('`')
      ? <code key={i} className="briefing-code">{part.slice(1, -1)}</code>
      : part
  );
}
