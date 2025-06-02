function parseInline(text) {
  return text.split(/(`[^`]+`)/).map((part, i) =>
    part.startsWith('`') && part.endsWith('`')
      ? <code key={i} className="briefing-code">{part.slice(1, -1)}</code>
      : part
  );
}

export function Interlude({ level, onNext }) {
  return (
    <div className="interlude">
      <div className="panel interlude-panel">
        <div className="panel-title">{level.title}</div>
        <pre className="interlude-body">{parseInline(level.body)}</pre>
        {onNext && (
          <div className="interlude-nav">
            <button onClick={onNext}>Next Chapter →</button>
          </div>
        )}
      </div>
    </div>
  );
}
