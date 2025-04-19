export const Lit = (value) => ({
  label: String(value),
  evaluate: () => value,
});

export const V = (name) => ({
  label: name,
  evaluate: (_threadState, memoryVars) => memoryVars[name].value,
});

export const Add = (left, right) => ({
  label: `${left.label} + ${right.label}`,
  evaluate: (threadState, memoryVars) => left.evaluate(threadState, memoryVars) + right.evaluate(threadState, memoryVars),
});

export const Sub = (left, right) => ({
  label: `${left.label} - ${right.label}`,
  evaluate: (threadState, memoryVars) => left.evaluate(threadState, memoryVars) - right.evaluate(threadState, memoryVars),
});

export const Eq = (left, right) => ({
  label: `${left.label} == ${right.label}`,
  evaluate: (threadState, memoryVars) => left.evaluate(threadState, memoryVars) === right.evaluate(threadState, memoryVars),
});

export const Neq = (left, right) => ({
  label: `${left.label} != ${right.label}`,
  evaluate: (threadState, memoryVars) => left.evaluate(threadState, memoryVars) !== right.evaluate(threadState, memoryVars),
});

export const MonTryEnter = (monitorName) => ({
  label: `tryLock(${monitorName})`,
  evaluate: (threadState, memoryVars) => {
    const m = memoryVars[monitorName];
    if (m.lastLockedByThread !== null && m.lastLockedByThread !== threadState.id) {
      return false;
    }
    m.lastLockedByThread = threadState.id;
    m.lockCount = (m.lockCount > 0 ? m.lockCount : 0) + 1;
    return true;
  },
});
