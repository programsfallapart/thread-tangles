export const Lit = (value) => ({
  exprType: 'literal',
  value,
  label: String(value),
  evaluate: () => value,
});

export const V = (name) => ({
  exprType: 'variable',
  name,
  label: name,
  evaluate: (_threadState, memoryVars) => memoryVars[name].value,
});

export const Add = (left, right) => ({
  exprType: 'binary',
  op: 'add',
  left,
  right,
  label: `${left.label} + ${right.label}`,
  evaluate: (threadState, memoryVars) => left.evaluate(threadState, memoryVars) + right.evaluate(threadState, memoryVars),
});

export const Sub = (left, right) => ({
  exprType: 'binary',
  op: 'sub',
  left,
  right,
  label: `${left.label} - ${right.label}`,
  evaluate: (threadState, memoryVars) => left.evaluate(threadState, memoryVars) - right.evaluate(threadState, memoryVars),
});

export const Eq = (left, right) => ({
  exprType: 'binary',
  op: 'eq',
  left,
  right,
  label: `${left.label} == ${right.label}`,
  evaluate: (threadState, memoryVars) => left.evaluate(threadState, memoryVars) === right.evaluate(threadState, memoryVars),
});

export const Neq = (left, right) => ({
  exprType: 'binary',
  op: 'neq',
  left,
  right,
  label: `${left.label} != ${right.label}`,
  evaluate: (threadState, memoryVars) => left.evaluate(threadState, memoryVars) !== right.evaluate(threadState, memoryVars),
});

export const Lt = (left, right) => ({
  exprType: 'binary',
  op: 'lt',
  left,
  right,
  label: `${left.label} < ${right.label}`,
  evaluate: (threadState, memoryVars) => left.evaluate(threadState, memoryVars) < right.evaluate(threadState, memoryVars),
});

export const Gte = (left, right) => ({
  exprType: 'binary',
  op: 'gte',
  left,
  right,
  label: `${left.label} >= ${right.label}`,
  evaluate: (threadState, memoryVars) => left.evaluate(threadState, memoryVars) >= right.evaluate(threadState, memoryVars),
});

export const And = (left, right) => ({
  exprType: 'binary',
  op: 'and',
  left,
  right,
  label: `${left.label} && ${right.label}`,
  evaluate: (threadState, memoryVars) => left.evaluate(threadState, memoryVars) && right.evaluate(threadState, memoryVars),
});

export const QueueNotEmpty = (queueName) => ({
  exprType: 'variable',
  name: queueName,
  label: `${queueName}.notEmpty()`,
  evaluate: (_threadState, memoryVars) => memoryVars[queueName].value > 0,
});

export const QueueIsEmpty = (queueName) => ({
  exprType: 'variable',
  name: queueName,
  label: `${queueName}.isEmpty()`,
  evaluate: (_threadState, memoryVars) => memoryVars[queueName].value <= 0,
});

export const ListSize = (listName) => ({
  exprType: 'variable',
  name: listName,
  label: `${listName}.size()`,
  evaluate: (_threadState, memoryVars) => memoryVars[listName].value,
});

export const SemTryWait = (semName) => ({
  exprType: 'variable',
  name: semName,
  label: `${semName}.tryWait()`,
  evaluate: (_threadState, memoryVars) => {
    if (memoryVars[semName].value > 0) {
      memoryVars[semName].value--;
      return true;
    }
    return false;
  },
});
