import { Fragment } from 'react';

export function LevelSelect({ campaign, solvedSet, onSelect, onResetProgress }) {
  const isCompleted = (a, b) => solvedSet.has(a.id) && solvedSet.has(b.id);

  return (
    <div className="world-map">
      {campaign.map((chapter, ci) => (
        <Fragment key={chapter.name}>
          {ci === 1 && <div className="island-connector" />}
          {ci === 2 && <div className="island-bridge" />}
          <div className={`panel island${ci === 0 ? ' island-wide' : ''}`}>
            {ci === 0 && <span className="island-exit" />}
            {ci === 1 && <span className="island-entry" />}
            <div className="island-title">{chapter.name}</div>
            <p className="island-desc">{chapter.description}</p>
            <div className="island-track">
              {chapter.levels.map((level, li) => {
                const solved = solvedSet.has(level.id);
                const isInterlude = level.type === 'interlude';
                const prev = chapter.levels[li - 1];
                const traceCompleted = prev && isCompleted(prev, level);

                return (
                  <div key={level.id} className="track-segment">
                    {li > 0 && (
                      <span
                        className={`map-trace${traceCompleted ? ' completed' : ''}${isInterlude ? ' dashed' : ''}`}
                      />
                    )}
                    <div className="node-group">
                      <button
                        className={
                          'map-node'
                          + (solved ? ' solved' : '')
                          + (isInterlude ? ' interlude' : '')
                        }
                        onClick={() => onSelect(level)}
                        aria-label={level.name}
                      >
                        <span className="node-dot" />
                      </button>
                      <span className="node-label">{level.name}</span>
                      {!isInterlude && level.description && (
                        <span className="node-tooltip">{level.description}</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </Fragment>
      ))}
      {solvedSet.size > 0 && (
        <button className="btn-reset-progress" onClick={onResetProgress}>
          Reset Progress
        </button>
      )}
    </div>
  );
}
