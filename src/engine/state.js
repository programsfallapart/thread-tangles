export const autoIndent = (instructions) => {
  const openers = new Set(['If', 'IfLong', 'IfTryLock', 'IfLongTryLock', 'Else', 'While', 'Loop']);
  const closers = new Set(['EndIf', 'EndIfLong', 'Else', 'EndWhile', 'EndLoop']);
  let depth = 0;
  return instructions.map((instr) => {
    if (closers.has(instr.type)) depth = Math.max(0, depth - 1);
    const result = { ...instr, indent: depth };
    if (openers.has(instr.type)) depth++;
    return result;
  });
};

export const Thread = (name, instructions) => ({ name, instructions });

export const createLevel = ({
  id,
  name,
  description,
  briefing,
  victoryText,
  threads,
  variables = [],
}) => ({ id, name, description, briefing, victoryText, threads, variables });
