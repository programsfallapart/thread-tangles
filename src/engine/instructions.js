export const advance = (ts) => {
  if (ts.expanded) {
    ts.pc[1]++;
    if (ts.pc[1] >= ts.subStepCount) {
      ts.expanded = false;
      ts.subStepCount = 0;
      ts.pc = [ts.pc[0] + 1, 0];
    }
  } else {
    ts.pc = [ts.pc[0] + 1, 0];
  }
};

export const jumpTo = (ts, line) => {
  ts.pc = [line, 0];
  ts.expanded = false;
  ts.subStepCount = 0;
};

export const findMatch = (program, name, type) =>
  program.findIndex((instr) => instr.type === type && instr.name === name);

export const Noop = () => ({
  type: 'Noop',
  label: ';',
  expandable: false,
  isBlocking: null,
  exec: (ts) => { advance(ts); },
});

export const Flavor = (text) => ({
  type: 'Flavor',
  label: `${text};`,
  expandable: false,
  isBlocking: null,
  exec: (ts) => { advance(ts); },
});

export const ProtectedRegion = () => ({
  type: 'ProtectedRegion',
  label: 'protected_region();',
  expandable: false,
  isBlocking: null,
  exec: (ts) => { advance(ts); },
});

export const Failure = (label, reason) => ({
  type: 'Failure',
  label,
  expandable: false,
  isBlocking: null,
  exec: (_ts, _vars, _prog, ctx) => {
    ctx.setOutcome('win', reason);
  },
});

export const If = (expression, name) => ({
  type: 'If',
  name,
  label: `if (${expression.label}) {`,
  expandable: false,
  isBlocking: null,
  exec: (ts, vars, program) => {
    if (expression.evaluate(ts, vars)) {
      advance(ts);
    } else {
      const endIdx = findMatch(program, name, 'EndIf');
      jumpTo(ts, endIdx);
    }
  },
});

export const EndIf = (name) => ({
  type: 'EndIf',
  name,
  label: '}',
  expandable: false,
  isBlocking: null,
  exec: (ts) => { advance(ts); },
});

export const IfLong = (expression, name) => ({
  type: 'IfLong',
  name,
  label: `if (${expression.label}) {`,
  expandable: false,
  isBlocking: null,
  exec: (ts, vars, program) => {
    if (expression.evaluate(ts, vars)) {
      advance(ts);
    } else {
      const elseIdx = findMatch(program, name, 'Else');
      jumpTo(ts, elseIdx + 1);
    }
  },
});

export const Else = (name) => ({
  type: 'Else',
  name,
  label: '} else {',
  expandable: false,
  isBlocking: null,
  exec: (ts, vars, program) => {
    const endIdx = findMatch(program, name, 'EndIfLong');
    jumpTo(ts, endIdx);
  },
});

export const EndIfLong = (name) => ({
  type: 'EndIfLong',
  name,
  label: '}',
  expandable: false,
  isBlocking: null,
  exec: (ts) => { advance(ts); },
});

export const While = (expression, name) => ({
  type: 'While',
  name,
  label: `while (${expression.label}) {`,
  expandable: false,
  isBlocking: null,
  exec: (ts, vars, program) => {
    if (expression.evaluate(ts, vars)) {
      advance(ts);
    } else {
      const endIdx = findMatch(program, name, 'EndWhile');
      jumpTo(ts, endIdx + 1);
    }
  },
});

export const EndWhile = (name) => ({
  type: 'EndWhile',
  name,
  label: '}',
  expandable: false,
  isBlocking: null,
  exec: (ts, vars, program) => {
    const whileIdx = findMatch(program, name, 'While');
    jumpTo(ts, whileIdx);
  },
});

export const Loop = (name) => ({
  type: 'Loop',
  name,
  label: 'loop {',
  expandable: false,
  isBlocking: null,
  exec: (ts) => { advance(ts); },
});

export const EndLoop = (name) => ({
  type: 'EndLoop',
  name,
  label: '}',
  expandable: false,
  isBlocking: null,
  exec: (ts, vars, program) => {
    const loopIdx = findMatch(program, name, 'Loop');
    jumpTo(ts, loopIdx);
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
      exec: (ts, vars) => {
        ts.temp = expression.evaluate(ts, vars);
        advance(ts);
      },
    },
    {
      label: `${varName} = temp`,
      isBlocking: null,
      exec: (ts, vars) => {
        vars[varName].value = ts.temp;
        advance(ts);
      },
    },
  ],
  exec: (ts, vars) => {
    vars[varName].value = expression.evaluate(ts, vars);
    advance(ts);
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
      exec: (ts, vars) => {
        ts.temp = vars[varName].value + 1;
        advance(ts);
      },
    },
    {
      label: `${varName} = temp`,
      isBlocking: null,
      exec: (ts, vars) => {
        vars[varName].value = ts.temp;
        advance(ts);
      },
    },
  ],
  exec: (ts, vars) => {
    vars[varName].value++;
    advance(ts);
  },
});

export const AtomicInc = (varName) => ({
  type: 'AtomicInc',
  label: `Interlocked.Increment(ref ${varName});`,
  expandable: false,
  isBlocking: null,
  exec: (ts, vars) => {
    vars[varName].value++;
    advance(ts);
  },
});
