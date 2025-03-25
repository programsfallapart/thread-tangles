export const boolVar = (name, defaultValue) => ({
  name,
  kind: 'bool',
  value: defaultValue,
});

export const intVar = (name, defaultValue) => ({
  name,
  kind: 'int',
  value: defaultValue,
});

export const varDisplay = (v) => {
  switch (v.kind) {
    case 'bool':
      return String(v.value);
    case 'int':
      return String(v.value);
    default:
      return String(v.value);
  }
};

export const varKind = (v) => v.kind;
