export function Briefing({ text }) {
  return (
    <div className="panel briefing-panel" style={{ marginBottom: 16 }}>
      <div className="panel-title">mission briefing</div>
      <pre className="briefing-body">{text}</pre>
    </div>
  );
}
