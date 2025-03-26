import { varDisplay, varKind } from '../engine/variables.js';

export function VarsPanel({ vars }) {
  const entries = Object.values(vars);
  if (entries.length === 0) return null;

  return (
    <div className="vars-bar">
      <span className="vars-bar-label">shared memory</span>
      {entries.map((v) => (
        <div key={v.name} className={`var-chip var-chip--${varKind(v)}`}>
          <span className="var-chip-name">{v.name}</span>
          <span className="var-chip-eq">=</span>
          <span className="var-chip-value">{varDisplay(v)}</span>
        </div>
      ))}
    </div>
  );
}
