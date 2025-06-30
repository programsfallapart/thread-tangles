import { Fragment } from 'react';

const COLS = 4;

const computeSnake = (levels, cols) => {
  const nodes = levels.map((level, i) => {
    const row = Math.floor(i / cols);
    const posInRow = i % cols;
    const reversed = row % 2 === 1;
    const col = reversed ? cols - 1 - posInRow : posInRow;
    const nextRow = i < levels.length - 1 ? Math.floor((i + 1) / cols) : row;
    const hasTurn = nextRow !== row;
    const turnNextId = hasTurn ? levels[i + 1].id : null;
    return { level, row, col, hasTurn, turnNextId };
  });

  const traces = [];
  for (let i = 1; i < nodes.length; i++) {
    const prev = nodes[i - 1];
    const curr = nodes[i];
    if (prev.row === curr.row) {
      const minCol = Math.min(prev.col, curr.col);
      traces.push({
        row: curr.row,
        col: minCol,
        prevId: prev.level.id,
        currId: curr.level.id,
      });
    }
  }

  return { nodes, traces };
};

export function LevelSelect({ campaign, solvedSet, onSelect, onResetProgress }) {

  return (
    <div className="world-map">
      {campaign.map((chapter, ci) => {
        const { nodes, traces } = computeSnake(chapter.levels, COLS);
        const isWide = ci === 0;
        const pairPos = ci > 0 ? (ci - 1) % 2 : -1;
        const needsConnector = ci > 0 && pairPos === 0;
        const needsBridge = ci > 0 && pairPos === 1;
        const isFirstConnector = needsConnector && ci === 1;

        return (
          <Fragment key={chapter.name}>
            {needsConnector && (
              <div className="island-connector" />
            )}
            {needsBridge && <div className="island-bridge" />}
            <div className={`panel island${isWide ? ' island-wide' : ''}`}>
              {isWide && campaign.length > 1 && <span className="island-exit" />}
              {isFirstConnector && <span className="island-entry" />}
              <div className="island-title">{chapter.name}</div>
              <p className="island-desc">{chapter.description}</p>
              <div className="island-snake">
                {traces.map((t, ti) => {
                  const done = solvedSet.has(t.prevId) && solvedSet.has(t.currId);
                  return (
                    <span
                      key={`t-${ti}`}
                      className={`snake-trace-h${done ? ' completed' : ''}`}
                      style={{
                        gridRow: t.row + 1,
                        gridColumn: `${t.col + 1} / ${t.col + 3}`,
                      }}
                    />
                  );
                })}
                {nodes.map(({ level, row, col, hasTurn, turnNextId }) => {
                  const solved = solvedSet.has(level.id);
                  const isInterlude = level.type === 'interlude';
                  const turnDone = hasTurn
                    && solvedSet.has(level.id) && solvedSet.has(turnNextId);

                  return (
                    <div
                      key={level.id}
                      className={
                        'snake-node'
                        + (hasTurn ? ' has-turn' : '')
                        + (turnDone ? ' turn-done' : '')
                      }
                      style={{ gridRow: row + 1, gridColumn: col + 1 }}
                    >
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
                  );
                })}
              </div>
            </div>
          </Fragment>
        );
      })}
      {solvedSet.size > 0 && (
        <button className="btn-reset-progress" onClick={onResetProgress}>
          Reset Progress
        </button>
      )}
    </div>
  );
}
