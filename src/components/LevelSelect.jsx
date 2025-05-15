export function LevelSelect({ campaign, onSelect }) {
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
                <button
                  className="level-item"
                  onClick={() => onSelect(level)}
                >
                  <span className="level-name">{level.name}</span>
                  <span className="level-desc">{level.description.slice(0, 60)}…</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
