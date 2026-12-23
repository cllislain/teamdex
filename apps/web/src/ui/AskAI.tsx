import { useState, type ReactNode } from 'react';
import { MAX_ANSWER } from '../answers.ts';

interface Props {
  /** What to take screenshots of. */
  readonly shots: ReactNode;
  readonly instructions: string;
  /** What the instructions hold. */
  readonly about: string;
  /** Anything else to send along. */
  readonly extra?: ReactNode;
  /** Reads the answers. Gives back what is wrong with them, or null when they are good. */
  readonly read: (answers: readonly string[]) => string | null;
}

/** The three steps from screenshots to numbers: the owner's own AI chat reads them, so nothing leaves this PC by itself. */
export function AskAI({ shots, instructions, about, extra, read }: Props) {
  const [answer, setAnswer] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const files = async (list: FileList | null) => {
    if (!list || list.length === 0) return;
    const texts = [...list].slice(0, 30).map((f) => (f.size > MAX_ANSWER ? Promise.resolve('') : f.text()));
    setProblem(read(await Promise.all(texts)));
  };
  return (
    <ol className="steps">
      <li>
        <h3>Take screenshots in the game</h3>
        {shots}
      </li>
      <li>
        <h3>Send them to an AI, with these instructions</h3>
        <p>Any AI chat that reads pictures works. {about}</p>
        <div className="row">
          <button
            type="button"
            className="main"
            onClick={() => {
              void navigator.clipboard.writeText(instructions).then(() => {
                setCopied(true);
              });
            }}
          >
            {copied ? 'Copied' : 'Copy the instructions'}
          </button>
        </div>
        <details>
          <summary>Read them first</summary>
          <pre>{instructions}</pre>
        </details>
        {extra}
      </li>
      <li>
        <h3>Bring the answer back</h3>
        <p>Paste it, or pick the file. Several files count as one list. You check everything before it is saved.</p>
        <textarea
          aria-label="The answer of the AI"
          placeholder="Paste the answer here"
          rows={5}
          value={answer}
          onChange={(e) => {
            setAnswer(e.target.value);
          }}
        />
        <div className="row">
          <button
            type="button"
            className="main"
            disabled={answer.trim() === ''}
            onClick={() => {
              setProblem(read([answer]));
            }}
          >
            Read it
          </button>
          <label className="button">
            Pick files
            <input
              type="file"
              multiple
              accept="application/json,.json,.txt,.md"
              className="unseen"
              onChange={(e) => {
                void files(e.target.files).then(() => {
                  e.target.value = '';
                });
              }}
            />
          </label>
        </div>
        {problem !== null && (
          <p className="bad" role="alert">
            {problem}
          </p>
        )}
      </li>
    </ol>
  );
}
