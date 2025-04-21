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
