import { displayVar } from '../engine/definitions.js';

export function SharedMemoryPanel({ memory }) {
  const entries = Object.values(memory);
  if (entries.length === 0) return null;

  return (
    <div className="vars-bar">
      <span className="vars-bar-label">shared memory</span>
      {entries.map((v) => (
        <div key={v.name} className={`var-chip var-chip--${v.kind}`}>
          <span className="var-chip-name">{v.name}</span>
          <span className="var-chip-eq">=</span>
          <span className="var-chip-value">{displayVar(v)}</span>
        </div>
      ))}
    </div>
  );
}
