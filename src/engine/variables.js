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

export const objVar = (name) => ({
  name,
  kind: 'object',
  value: null,
  lastLockedByThread: null,
  lockCount: 0,
  waiting: [],
});

export const varDisplay = (v) => {
  switch (v.kind) {
    case 'bool':
      return String(v.value);
    case 'int':
      return String(v.value);
    case 'object':
      if (v.lockCount <= 0) return '[unlocked]';
      return v.lockCount > 1
        ? `[locked: thread ${v.lastLockedByThread + 1}, depth ${v.lockCount}]`
        : `[locked: thread ${v.lastLockedByThread + 1}]`;
    default:
      return String(v.value);
  }
};

export const varKind = (v) => v.kind;
