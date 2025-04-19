export function ThreadPanel({ thread, memory, onStep, onExpand, victory }) {
  const { id, name, pc, expanded, subSteps, program, done, asleep } = thread;

  const blocked = !done && (() => {
    if (expanded && subSteps) {
      const sub = subSteps[pc[1]];
      return Boolean(sub?.isBlocking?.(thread, memory));
    }
    const instr = program?.[pc[0]];
    return Boolean(instr?.isBlocking?.(thread, memory));
  })();

  const statusLabel = done ? 'done' : asleep ? 'sleeping' : blocked ? 'blocked' : 'ready';

  const canExpand = !done && !expanded && !victory && Boolean(program?.[pc[0]]?.expandable);

  return (
    <div className={`thread-panel${!done && !blocked ? ' active' : ''}`}>
      <div className="thread-header">
        <span className="thread-name">{name}</span>
        <span className={`thread-status${blocked || asleep ? ' blocked' : done ? ' done' : ''}`}>
          {statusLabel}
        </span>
      </div>

      <ul className="instruction-list">
        {(program || []).map((instr, i) => {
          const isCurrent = !done && i === pc[0];
          const isPast = done || i < pc[0];
          return (
            <li
              key={i}
              className={[
                'instruction-row',
                isCurrent ? 'current' : '',
                isPast && !isCurrent ? 'executed' : '',
                instr.type === 'ProtectedRegion' ? 'protected-region' : '',
              ].filter(Boolean).join(' ')}
            >
              <span
                className="instruction-indent"
                style={{ width: `${(instr.indent ?? 0) * 16}px` }}
              />
              <span className="instruction-label">{instr.label}</span>
              {instr.expandable && isCurrent && !expanded && (
                <span className="instruction-expandable-badge">[expandable]</span>
              )}
            </li>
          );
        })}

        {expanded && subSteps && (
          <li>
            <ul className="sub-instruction-list">
              {subSteps.map((sub, si) => {
                const isCurrent = si === pc[1];
                const isSubBlocked = isCurrent && Boolean(sub?.isBlocking?.(thread, memory));
                return (
                  <li
                    key={si}
                    className={[
                      'sub-instruction-row',
                      isCurrent ? 'current' : si < pc[1] ? 'executed' : '',
                      isSubBlocked ? 'blocking' : '',
                    ].filter(Boolean).join(' ')}
                  >
                    {sub.label}
                  </li>
                );
              })}
            </ul>
          </li>
        )}
      </ul>

      {!done && !victory && (
        <div className="btn-row" style={{ padding: '8px 12px', borderTop: '1px solid var(--grey-dim)' }}>
          <button className="btn-step" onClick={() => onStep(id)}>
            Step
          </button>
          {canExpand && (
            <button className="btn-expand" onClick={() => onExpand(id)}>
              Expand
            </button>
          )}
        </div>
      )}
    </div>
  );
}
