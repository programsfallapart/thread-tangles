export const autoIndent = (instructions) => {
  const openers = new Set(['If', 'IfTryLock', 'Else', 'While', 'Loop']);
  const closers = new Set(['EndIf', 'Else', 'EndWhile', 'EndLoop']);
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
}) => ({ id, name, type: 'puzzle', description, briefing, victoryText, threads, variables });

export const createInterlude = ({ id, name, title, body }) =>
  ({ id, name, title, body, type: 'interlude' });

export const createPlaceholder = ({ id, name, description }) =>
  ({ id, name, description, type: 'placeholder' });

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

export const objVar = (name, typeName) => ({
  name,
  kind: 'obj',
  typeName,
  value: null,
});

export const lockVar = (name) => ({
  name,
  kind: 'lock',
  value: null,
  lastLockedByThread: null,
  lockCount: 0,
  waiting: [],
});

export const queueVar = (name, typeName, initialCount) => ({
  name,
  kind: 'queue',
  typeName,
  value: initialCount,
});

export const listVar = (name, initialSize) => ({
  name,
  kind: 'list',
  value: initialSize,
});

export const semVar = (name, initialValue) => ({
  name,
  kind: 'sem',
  value: initialValue,
});

export const displayVar = (v) => {
  switch (v.kind) {
    case 'bool':
      return String(v.value);
    case 'int':
      return String(v.value);
    case 'obj':
      return v.value === null ? 'null' : v.typeName;
    case 'lock':
      if (v.lockCount <= 0) return '[unlocked]';
      return v.lockCount > 1
        ? `[locked: thread ${v.lastLockedByThread + 1}, depth ${v.lockCount}]`
        : `[locked: thread ${v.lastLockedByThread + 1}]`;
    case 'queue':
      return `[items: ${v.value}]`;
    case 'list':
      return `[size: ${v.value}]`;
    case 'sem':
      return `[permits: ${v.value}]`;
    default:
      return String(v.value);
  }
};
