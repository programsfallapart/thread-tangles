import { varDisplay, varKind } from '../engine/variables.js';

export function VarsPanel({ vars }) {
  const entries = Object.values(vars);
  if (entries.length === 0) return null;

  return (
    <div className="panel vars-panel">
      <div className="panel-title">shared memory</div>
      <table className="variable-table">
        <thead>
          <tr>
            <th>name</th>
            <th>kind</th>
            <th>state</th>
          </tr>
        </thead>
        <tbody>
          {entries.map((v) => (
            <tr key={v.name}>
              <td>{v.name}</td>
              <td className="variable-kind">{varKind(v)}</td>
              <td>{varDisplay(v)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
