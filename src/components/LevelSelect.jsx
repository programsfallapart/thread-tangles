export function LevelSelect({ campaign, solvedSet, onSelect, onResetProgress }) {
  return (
    <div className="level-select">
      {campaign.map((chapter) => (
        <div key={chapter.name} className="panel" style={{ marginBottom: 20 }}>
          <div className="panel-title">{chapter.name}</div>
          <p style={{ color: 'var(--grey)', fontSize: 11, marginBottom: 10 }}>
            {chapter.description}
          </p>
          <ul className="level-list">
            {chapter.levels.map((level) => (
              <li key={level.id}>
                {level.type === 'interlude' ? (
                  <button
                    className={`level-item interlude-item${solvedSet.has(level.id) ? ' read' : ''}`}
                    onClick={() => onSelect(level)}
                  >
                    <span className="level-name">{level.name}</span>
                  </button>
                ) : (
                  <button
                    className={`level-item${solvedSet.has(level.id) ? ' solved' : ''}`}
                    onClick={() => onSelect(level)}
                  >
                    <span className="level-name">
                      {level.name}
                      {solvedSet.has(level.id) && <span className="solved-badge">SOLVED</span>}
                    </span>
                    <span className="level-desc">{level.description.slice(0, 60)}…</span>
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>
      ))}
      {solvedSet.size > 0 && (
        <button className="btn-reset-progress" onClick={onResetProgress}>
          Reset Progress
        </button>
      )}
    </div>
  );
}
