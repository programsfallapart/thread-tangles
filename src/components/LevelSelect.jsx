import { Fragment } from 'react';

const COLS = 4;

const snakeCol = (index, cols) => {
  const row = Math.floor(index / cols);
  const posInRow = index % cols;
  return row % 2 === 1 ? cols - 1 - posInRow : posInRow;
};

const getPanelType = (ci, len) => {
  if (ci === 0 || (ci === len - 1 && (ci - 1) % 2 === 0)) return 'wide';
  return (ci - 1) % 2 === 0 ? 'left' : 'right';
};

const ISLAND_PAD = 32;
const SNAKE_PAD = 12;
const MAP_GAP = 48;
const INSET = ISLAND_PAD + SNAKE_PAD;
const HALF_GAP = MAP_GAP / 2;

const connectorX = (col, panelType) => {
  const f = (2 * col + 1) / (2 * COLS);
  if (panelType === 'wide') {
    return `calc(${f * 100}% + ${INSET * (1 - 2 * f)}px)`;
  }
  if (panelType === 'left') {
    return `calc(${f * 50}% + ${INSET - f * (2 * INSET + HALF_GAP)}px)`;
  }
  return `calc(${50 + f * 50}% + ${INSET + HALF_GAP - f * (2 * INSET + HALF_GAP)}px)`;
};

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
      <div className="panel welcome-panel">
        <div className="welcome-title">Welcome !</div>
        <p className="welcome-body">
          You have $100 in your bank account. You withdraw $80. The
          bank&apos;s server handles your request twice: two threads both read current balance
          ($100), both approve ($100 >= $80), both deduct. The balance is now -$60. Welcome to {' '}<strong>concurrency bugs</strong>, the
          kind of chaos that happens when two tasks touch the same data at
          the same moment.
        </p>
        <p className="welcome-body">
          Therac-25, a radiation therapy machine, killed three patients. The
          Northeast blackout of 2003 left 55 million people in the dark. The Mars Pathfinder rebooted
          itself on another planet. These are all concurrency bugs.
        </p>
        <p className="welcome-body">
          Now it is your turn to study concurrency. <strong>Find the interleaving that triggers the bug.</strong>
        </p>
      </div>
      {campaign.map((chapter, ci) => {
        const { nodes, traces } = computeSnake(chapter.levels, COLS);
        const pairPos = ci > 0 ? (ci - 1) % 2 : -1;
        const isLast = ci === campaign.length - 1;
        const isWide = ci === 0 || (isLast && pairPos === 0);
        const needsConnector = ci > 0 && pairPos === 0;
        const needsBridge = ci > 0 && pairPos === 1;

        const connectorStyle = needsConnector ? (() => {
          const prevIdx = ci - 1;
          const prevExitCol = snakeCol(campaign[prevIdx].levels.length - 1, COLS);
          const prevType = getPanelType(prevIdx, campaign.length);
          const currType = getPanelType(ci, campaign.length);
          return {
            '--exit-x': connectorX(prevExitCol, prevType),
            '--entry-x': connectorX(0, currType),
          };
        })() : null;

        return (
          <Fragment key={chapter.name}>
            {needsConnector && (
              <div className="island-connector" style={connectorStyle}>
                <span className="conn-h" />
              </div>
            )}
            {needsBridge && <div className="island-bridge" />}
            <div className={`panel island${isWide ? ' island-wide' : ''}`}>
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
                  const isPlaceholder = level.type === 'placeholder';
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
                          + (isPlaceholder ? ' placeholder' : '')
                        }
                        onClick={() => !isPlaceholder && onSelect(level)}
                        disabled={isPlaceholder}
                        aria-label={level.name}
                      >
                        <span className="node-dot" />
                      </button>
                      <span className="node-label">{level.name}</span>
                      {!isInterlude && !isPlaceholder && level.description && (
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
