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

export const CriticalSection = () => ({
  type: 'CriticalSection',
  label: 'protected_region();',
  expandable: false,
  isBlocking: null,
  exec: (ts) => { advance(ts); },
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
