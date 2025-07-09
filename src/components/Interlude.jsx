import { parseInline } from '../utils/parseInline.jsx';

export function Interlude({ level, onNext }) {
  return (
    <div className="interlude">
      <div className="panel interlude-panel">
        <div className="panel-title">{level.title}</div>
        <section className="interlude-body">{parseInline(level.body)}</section>
        {onNext && (
          <div className="interlude-nav">
            <button onClick={onNext}>Next Chapter →</button>
          </div>
        )}
      </div>
    </div>
  );
}
