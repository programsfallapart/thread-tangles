export const advance = (threadState) => {
  if (threadState.expanded) {
    threadState.pc[1]++;
    if (threadState.pc[1] >= threadState.subStepCount) {
      threadState.expanded = false;
      threadState.subStepCount = 0;
      threadState.pc = [threadState.pc[0] + 1, 0];
    }
  } else {
    threadState.pc = [threadState.pc[0] + 1, 0];
  }
};

export const jumpTo = (threadState, line) => {
  threadState.pc = [line, 0];
  threadState.expanded = false;
  threadState.subStepCount = 0;
};

export const findMatch = (program, name, type) =>
  program.findIndex((instr) => instr.type === type && instr.name === name);

export const Noop = () => ({
  type: 'Noop',
  label: ';',
  expandable: false,
  isBlocking: null,
  exec: (threadState) => { advance(threadState); },
});

export const Flavor = (text) => ({
  type: 'Flavor',
  label: `${text};`,
  expandable: false,
  isBlocking: null,
  exec: (threadState) => { advance(threadState); },
});

export const ProtectedRegion = () => ({
  type: 'ProtectedRegion',
  label: 'protected_region();',
  expandable: false,
  isBlocking: null,
  exec: (threadState) => { advance(threadState); },
});

export const Failure = (label, reason) => ({
  type: 'Failure',
  label,
  expandable: false,
  isBlocking: null,
  exec: (_threadState, _memoryVars, _prog, ctx) => {
    ctx.setOutcome('win', reason);
  },
});

export const If = (expression, name) => ({
  type: 'If',
  name,
  label: `if (${expression.label}) {`,
  expandable: false,
  isBlocking: null,
  exec: (threadState, memoryVars, program) => {
    if (expression.evaluate(threadState, memoryVars)) {
      advance(threadState);
    } else {
      const endIdx = findMatch(program, name, 'EndIf');
      jumpTo(threadState, endIdx);
    }
  },
});

export const EndIf = (name) => ({
  type: 'EndIf',
  name,
  label: '}',
  expandable: false,
  isBlocking: null,
  exec: (threadState) => { advance(threadState); },
});

export const IfLong = (expression, name) => ({
  type: 'IfLong',
  name,
  label: `if (${expression.label}) {`,
  expandable: false,
  isBlocking: null,
  exec: (threadState, memoryVars, program) => {
    if (expression.evaluate(threadState, memoryVars)) {
      advance(threadState);
    } else {
      const elseIdx = findMatch(program, name, 'Else');
      jumpTo(threadState, elseIdx + 1);
    }
  },
});

export const Else = (name) => ({
  type: 'Else',
  name,
  label: '} else {',
  expandable: false,
  isBlocking: null,
  exec: (threadState, _memoryVars, program) => {
    const endIdx = findMatch(program, name, 'EndIfLong');
    jumpTo(threadState, endIdx);
  },
});

export const EndIfLong = (name) => ({
  type: 'EndIfLong',
  name,
  label: '}',
  expandable: false,
  isBlocking: null,
  exec: (threadState) => { advance(threadState); },
});

export const While = (expression, name) => ({
  type: 'While',
  name,
  label: `while (${expression.label}) {`,
  expandable: false,
  isBlocking: null,
  exec: (threadState, memoryVars, program) => {
    if (expression.evaluate(threadState, memoryVars)) {
      advance(threadState);
    } else {
      const endIdx = findMatch(program, name, 'EndWhile');
      jumpTo(threadState, endIdx + 1);
    }
  },
});

export const EndWhile = (name) => ({
  type: 'EndWhile',
  name,
  label: '}',
  expandable: false,
  isBlocking: null,
  exec: (threadState, _memoryVars, program) => {
    const whileIdx = findMatch(program, name, 'While');
    jumpTo(threadState, whileIdx);
  },
});

export const Loop = (name) => ({
  type: 'Loop',
  name,
  label: 'loop {',
  expandable: false,
  isBlocking: null,
  exec: (threadState) => { advance(threadState); },
});

export const EndLoop = (name) => ({
  type: 'EndLoop',
  name,
  label: '}',
  expandable: false,
  isBlocking: null,
  exec: (threadState, _memoryVars, program) => {
    const loopIdx = findMatch(program, name, 'Loop');
    jumpTo(threadState, loopIdx);
  },
});

export const Assign = (varName, expression) => ({
  type: 'Assign',
  label: `${varName} = ${expression.label};`,
  expandable: true,
  isBlocking: null,
  expand: () => [
    {
      label: `temp = ${expression.label}`,
      isBlocking: null,
      exec: (threadState, memoryVars) => {
        threadState.temp = expression.evaluate(threadState, memoryVars);
        advance(threadState);
      },
    },
    {
      label: `${varName} = temp`,
      isBlocking: null,
      exec: (threadState, memoryVars) => {
        memoryVars[varName].value = threadState.temp;
        advance(threadState);
      },
    },
  ],
  exec: (threadState, memoryVars) => {
    memoryVars[varName].value = expression.evaluate(threadState, memoryVars);
    advance(threadState);
  },
});

export const Inc = (varName) => ({
  type: 'Inc',
  label: `${varName}++;`,
  expandable: true,
  isBlocking: null,
  expand: () => [
    {
      label: `temp = ${varName} + 1`,
      isBlocking: null,
      exec: (threadState, memoryVars) => {
        threadState.temp = memoryVars[varName].value + 1;
        advance(threadState);
      },
    },
    {
      label: `${varName} = temp`,
      isBlocking: null,
      exec: (threadState, memoryVars) => {
        memoryVars[varName].value = threadState.temp;
        advance(threadState);
      },
    },
  ],
  exec: (threadState, memoryVars) => {
    memoryVars[varName].value++;
    advance(threadState);
  },
});

export const AtomicInc = (varName) => ({
  type: 'AtomicInc',
  label: `Interlocked.Increment(ref ${varName});`,
  expandable: false,
  isBlocking: null,
  exec: (threadState, memoryVars) => {
    memoryVars[varName].value++;
    advance(threadState);
  },
});
