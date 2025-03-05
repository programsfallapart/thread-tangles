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

export const Eq = (left, right) => ({
  label: `${left.label} == ${right.label}`,
  evaluate: (ts, vars) => left.evaluate(ts, vars) === right.evaluate(ts, vars),
});
