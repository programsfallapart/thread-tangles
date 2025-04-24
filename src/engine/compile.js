const controlError = (threadName, index, message) =>
  new Error(`[compile:${threadName}:${index}] ${message}`);

const symbolError = (threadName, index, message) =>
  new Error(`[validate:${threadName}:${index}] ${message}`);

const validateExpression = (expr, variablesByName, threadName, index) => {
  if (!expr || typeof expr !== 'object') {
    throw symbolError(threadName, index, 'Invalid expression object.');
  }

  switch (expr.exprType) {
    case 'literal':
      return;
    case 'variable':
      if (!variablesByName.has(expr.name)) {
        throw symbolError(threadName, index, `Unknown variable "${expr.name}" in expression.`);
      }
      return;
    case 'binary':
      validateExpression(expr.left, variablesByName, threadName, index);
      validateExpression(expr.right, variablesByName, threadName, index);
      return;
    default:
      throw symbolError(
        threadName,
        index,
        `Expression "${expr.label ?? 'unknown'}" is missing compile metadata (exprType).`
      );
  }
};

const validateInstructionSymbols = (instruction, variablesByName, threadName, index) => {
  const requireVariable = (name, purpose) => {
    if (!variablesByName.has(name)) {
      throw symbolError(threadName, index, `Unknown variable "${name}" used by ${purpose}.`);
    }
  };

  const requireLock = (name, purpose) => {
    requireVariable(name, purpose);
    const variable = variablesByName.get(name);
    if (variable.kind !== 'lock') {
      throw symbolError(
        threadName,
        index,
        `${purpose} expects a lock variable, but "${name}" is "${variable.kind}".`
      );
    }
  };

  switch (instruction.type) {
    case 'Assign':
      requireVariable(instruction.varName, 'Assign');
      validateExpression(instruction.expression, variablesByName, threadName, index);
      return;
    case 'Inc':
    case 'AtomicInc':
      requireVariable(instruction.varName, instruction.type);
      return;
    case 'If':
    case 'IfLong':
    case 'While':
      validateExpression(instruction.expression, variablesByName, threadName, index);
      return;
    case 'Lock':
    case 'Unlock':
    case 'IfTryLock':
    case 'IfLongTryLock':
      requireLock(instruction.lockName, instruction.type);
      return;
    default:
      return;
  }
};

const compileProgram = (program, threadName) => {
  const falseJump = Array(program.length).fill(null);
  const skipElse = Array(program.length).fill(null);
  const backJump = Array(program.length).fill(null);
  const stack = [];

  const expectTop = (kind, name, index, humanReadable) => {
    const top = stack[stack.length - 1];
    if (!top || top.kind !== kind || top.name !== name) {
      throw controlError(
        threadName,
        index,
        `${humanReadable} "${name}" does not match the current open block.`
      );
    }
    return top;
  };

  const requireName = (instruction, index) => {
    if (typeof instruction.name !== 'string' || instruction.name.length === 0) {
      throw controlError(
        threadName,
        index,
        `${instruction.type} is missing a non-empty block name.`
      );
    }
  };

  program.forEach((instruction, index) => {
    switch (instruction.type) {
      case 'If':
      case 'IfTryLock':
        requireName(instruction, index);
        stack.push({ kind: 'if', name: instruction.name, startIndex: index });
        return;
      case 'IfLong':
      case 'IfLongTryLock':
        requireName(instruction, index);
        stack.push({ kind: 'ifLong', name: instruction.name, startIndex: index, elseIndex: null });
        return;
      case 'While':
        requireName(instruction, index);
        stack.push({ kind: 'while', name: instruction.name, startIndex: index });
        return;
      case 'Loop':
        requireName(instruction, index);
        stack.push({ kind: 'loop', name: instruction.name, startIndex: index });
        return;
      case 'Else': {
        requireName(instruction, index);
        const top = expectTop('ifLong', instruction.name, index, 'Else');
        if (top.elseIndex !== null) {
          throw controlError(threadName, index, `Else "${instruction.name}" appears more than once.`);
        }
        falseJump[top.startIndex] = index + 1;
        top.elseIndex = index;
        return;
      }
      case 'EndIf': {
        requireName(instruction, index);
        const top = expectTop('if', instruction.name, index, 'EndIf');
        falseJump[top.startIndex] = index;
        stack.pop();
        return;
      }
      case 'EndIfLong': {
        requireName(instruction, index);
        const top = expectTop('ifLong', instruction.name, index, 'EndIfLong');
        if (top.elseIndex === null) {
          throw controlError(
            threadName,
            index,
            `IfLong "${instruction.name}" is missing an Else block.`
          );
        }
        skipElse[top.elseIndex] = index;
        stack.pop();
        return;
      }
      case 'EndWhile': {
        requireName(instruction, index);
        const top = expectTop('while', instruction.name, index, 'EndWhile');
        falseJump[top.startIndex] = index + 1;
        backJump[index] = top.startIndex;
        stack.pop();
        return;
      }
      case 'EndLoop': {
        requireName(instruction, index);
        const top = expectTop('loop', instruction.name, index, 'EndLoop');
        backJump[index] = top.startIndex;
        stack.pop();
        return;
      }
      default:
        return;
    }
  });

  if (stack.length > 0) {
    const top = stack[stack.length - 1];
    throw controlError(
      threadName,
      top.startIndex,
      `Block "${top.name}" (${top.kind}) is not closed.`
    );
  }

  return { falseJump, skipElse, backJump };
};

const validateVariables = (variables) => {
  const byName = new Map();
  variables.forEach((variable, index) => {
    if (!variable?.name) {
      throw new Error(`[validate:variables:${index}] Variable is missing a name.`);
    }
    if (byName.has(variable.name)) {
      throw new Error(`[validate:variables:${index}] Duplicate variable name "${variable.name}".`);
    }
    byName.set(variable.name, variable);
  });
  return byName;
};

export const compileLevelPrograms = (level, programs) => {
  const variablesByName = validateVariables(level.variables ?? []);
  const compiledPrograms = programs.map((program, threadIndex) => {
    const threadName = level.threads[threadIndex]?.name ?? `Thread ${threadIndex + 1}`;
    program.forEach((instruction, index) => {
      validateInstructionSymbols(instruction, variablesByName, threadName, index);
    });
    return compileProgram(program, threadName);
  });

  return {
    variablesByName,
    compiledPrograms,
  };
};
