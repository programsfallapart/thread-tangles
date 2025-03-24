function parseBriefing(text) {
  return text.split(/(`[^`]+`)/).map((part, i) =>
    part.startsWith('`') && part.endsWith('`')
      ? <code key={i} className="briefing-code">{part.slice(1, -1)}</code>
      : part
  );
}

export function Briefing({ text }) {
  return (
    <div className="panel briefing-panel" style={{ marginTop: 16 }}>
      <div className="panel-title">mission briefing</div>
      <pre className="briefing-body">{parseBriefing(text)}</pre>
    </div>
  );
}
