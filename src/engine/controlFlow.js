export const getJumpTarget = (compiledProgram, jumpKind, index, instructionType, name) => {
  const target = compiledProgram?.[jumpKind]?.[index];
  if (!Number.isInteger(target)) {
    throw new Error(
      `[runtime:${instructionType}:${name ?? '?'}:${index}] Missing compiled jump target for "${jumpKind}".`
    );
  }
  return target;
};
