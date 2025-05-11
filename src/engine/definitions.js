export const autoIndent = (instructions) => {
  const openers = new Set(['If', 'IfLong', 'IfTryLock', 'IfLongTryLock', 'Else', 'While', 'Loop']);
  const closers = new Set(['EndIf', 'EndIfLong', 'Else', 'EndWhile', 'EndLoop']);
  let depth = 0;
  return instructions.map((instr) => {
    if (closers.has(instr.type)) depth = Math.max(0, depth - 1);
    const result = { ...instr, indent: depth };
    if (openers.has(instr.type)) depth++;
    return result;
  });
};

export const Thread = (name, instructions) => ({ name, instructions });

export const createLevel = ({
  id,
  name,
  description,
  briefing,
  victoryText,
  threads,
  variables = [],
}) => ({ id, name, description, briefing, victoryText, threads, variables });

export const boolVar = (name, defaultValue) => ({
  name,
  kind: 'bool',
  value: defaultValue,
});

export const intVar = (name, defaultValue) => ({
  name,
  kind: 'int',
  value: defaultValue,
});

export const lockVar = (name) => ({
  name,
  kind: 'lock',
  value: null,
  lastLockedByThread: null,
  lockCount: 0,
});

export const displayVar = (v) => {
  switch (v.kind) {
    case 'bool':
      return String(v.value);
    case 'int':
      return String(v.value);
    case 'lock':
      if (v.lockCount <= 0) return '[unlocked]';
      return v.lockCount > 1
        ? `[locked: thread ${v.lastLockedByThread + 1}, depth ${v.lockCount}]`
        : `[locked: thread ${v.lastLockedByThread + 1}]`;
    default:
      return String(v.value);
  }
};
