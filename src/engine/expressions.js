export const Lit = (value) => ({
  label: String(value),
  evaluate: () => value,
});

export const V = (name) => ({
  label: name,
  evaluate: (_ts, vars) => vars[name].value,
});

export const Add = (left, right) => ({
  label: `${left.label} + ${right.label}`,
  evaluate: (ts, vars) => left.evaluate(ts, vars) + right.evaluate(ts, vars),
});

export const Sub = (left, right) => ({
  label: `${left.label} - ${right.label}`,
  evaluate: (ts, vars) => left.evaluate(ts, vars) - right.evaluate(ts, vars),
});

export const Eq = (left, right) => ({
  label: `${left.label} == ${right.label}`,
  evaluate: (ts, vars) => left.evaluate(ts, vars) === right.evaluate(ts, vars),
});

export const Neq = (left, right) => ({
  label: `${left.label} != ${right.label}`,
  evaluate: (ts, vars) => left.evaluate(ts, vars) !== right.evaluate(ts, vars),
});

export const MonTryEnter = (monitorName) => ({
  label: `tryLock(${monitorName})`,
  evaluate: (ts, vars) => {
    const m = vars[monitorName];
    if (m.lastLockedByThread !== null && m.lastLockedByThread !== ts.id) {
      return false;
    }
    m.lastLockedByThread = ts.id;
    m.lockCount = (m.lockCount > 0 ? m.lockCount : 0) + 1;
    return true;
  },
});
