export function ThreadPanel({ thread, threadMeta, onStep, onExpand, victory }) {
  if (!threadMeta) {
    throw new Error('ThreadPanel requires threadMeta from engine selectors.');
  }

  const { id, name, pc, expanded, subSteps, program } = thread;

  const done = threadMeta.status.done;
  const blocked = threadMeta.status.blocked;
  const blockingReason = threadMeta.status.blockingReason;
  const statusLabel = threadMeta.status.statusLabel;

  const canStep = Boolean(!victory && threadMeta.actions.canStep);
  const canExpand = Boolean(!victory && threadMeta.actions.canExpand);

  return (
    <div className={`thread-panel${!done && !blocked ? ' active' : ''}`}>
      <div className="thread-header">
        <span className="thread-name">{name}</span>
        <span className={`thread-status${blocked ? ' blocked' : done ? ' done' : ''}`}>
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
                const isSubBlocked = isCurrent && blocked;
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

      {blockingReason && (
        <div className="blocking-reason">{blockingReason}</div>
      )}

      {canStep && (
        <div className="btn-row" style={{ padding: '8px 12px', borderTop: '1px solid var(--grey-dim)' }}>
          <button className="btn-step" onClick={() => onStep(id)} aria-label={`Step ${name}`}>
            Step
          </button>
          {canExpand && (
            <button className="btn-expand" onClick={() => onExpand(id)} aria-label={`Expand ${name}`}>
              Expand
            </button>
          )}
        </div>
      )}
    </div>
  );
}
