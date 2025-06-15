export function parseInline(text) {
  return text.split(/(`[^`]+`|\[[^\]]+\]|\*\*[^*]+\*\*)/).map((part, i) => {
    if (part.startsWith('`') && part.endsWith('`'))
      return <code key={i} className="briefing-code">{part.slice(1, -1)}</code>;
    if (part.startsWith('[') && part.endsWith(']'))
      return <kbd key={i} className="briefing-btn">{part.slice(1, -1)}</kbd>;
    if (part.startsWith('**') && part.endsWith('**'))
      return <strong key={i} className="briefing-emphasis">{part.slice(2, -2)}</strong>;
    return part;
  });
}
