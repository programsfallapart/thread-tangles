export const intVar = (name, defaultValue) => ({
  name,
  kind: 'int',
  value: defaultValue,
});

export const varDisplay = (v) => {
  switch (v.kind) {
    case 'int':
      return String(v.value);
    default:
      return String(v.value);
  }
};

export const varKind = (v) => v.kind;
