import { Fragment, type ReactNode } from "react";

function rich(s: string) {
  return s
    .split(/(\*\*[^*\n]+\*\*|`[^`\n]+`)/g)
    .map((part, i) =>
      part.startsWith("**") && part.length > 4 ? (
        <strong key={i}>{part.slice(2, -2)}</strong>
      ) : part.startsWith("`") && part.length > 2 ? (
        <code key={i}>{part.slice(1, -1)}</code>
      ) : (
        <Fragment key={i}>{part}</Fragment>
      ),
    );
}
const cols = (s: string) =>
  s
    .trim()
    .replace(/^\||\|$/g, "")
    .split("|")
    .map((t) => t.trim());

// Text nodes only, including untrusted labels from the test bank.
export function ResponseText({ text }: { text: string }) {
  const lines = text.split("\n");
  const out: ReactNode[] = [];
  for (let i = 0; i < lines.length; i++) {
    const s = lines[i].trim();
    if (!s) continue;
    if (
      s.includes("|") &&
      lines[i + 1]?.includes("|") &&
      cols(lines[i + 1]).every((v) => /^:?-{2,}:?$/.test(v))
    ) {
      const head = cols(s),
        rows: string[][] = [];
      i++;
      while (lines[i + 1]?.includes("|")) rows.push(cols(lines[++i]));
      out.push(
        <div key={i}>
          <table>
            <thead>
              <tr>
                {head.map((h, j) => (
                  <th key={j}>{rich(h)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r, j) => (
                <tr key={j}>
                  {r.map((v, k) => (
                    <td key={k}>{rich(v)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
    } else if (/^#{1,5} /.test(s)) out.push(<h3 key={i}>{rich(s.replace(/^#+ /, ""))}</h3>);
    else if (/^[-*] /.test(s))
      out.push(
        <ul key={i}>
          <li>{rich(s.slice(2))}</li>
        </ul>,
      );
    else out.push(<p key={i}>{rich(s)}</p>);
  }
  return out;
}
