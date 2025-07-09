import { parseInline } from '../utils/parseInline.jsx';

export function Briefing({ text }) {
  return (
    <div className="panel briefing-panel" style={{ marginTop: 16 }}>
      <div className="panel-title">mission briefing</div>
      <section className="briefing-body">{parseInline(text)}</section>
    </div>
  );
}
