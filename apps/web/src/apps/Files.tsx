import { useState } from 'react';
import { useTeamdex } from '../context.ts';
import { Icon } from '../desk/icons.tsx';
import { usePlace } from '../router.tsx';
import type { Save } from '../save.ts';

type File = Save['files'][number];

/** The owner's text files. */
export function Files() {
  const { save, dispatch, open } = useTeamdex();
  const files = save.files.toSorted((a, b) => b.changed - a.changed);
  const [made, setMade] = useState<string | null>(null);
  return (
    <div className="app">
      <div className="row">
        <button
          type="button"
          className="main"
          onClick={() => {
            const id = crypto.randomUUID();
            const file: File = { id, name: `Note ${save.files.length + 1}`, text: '', changed: Date.now() };
            dispatch({ type: 'set', part: { files: [file, ...save.files] } });
            setMade(id);
          }}
        >
          New note
        </button>
        {made !== null && save.files.some((f) => f.id === made) && (
          <button
            type="button"
            onClick={() => {
              open(`/files/${made}`);
            }}
          >
            Open it
          </button>
        )}
      </div>
      {files.length === 0 && (
        <p className="muted">No notes yet. Notes on a single costume live on its character&apos;s page.</p>
      )}
      <ul className="file-grid">
        {files.map((f) => (
          <li key={f.id}>
            <button
              type="button"
              onClick={() => {
                open(`/files/${f.id}`);
              }}
            >
              <Icon sign="files" />
              <strong>{f.name}</strong>
              <small>{f.text.trim() === '' ? 'Empty' : f.text.trim().split('\n')[0]?.slice(0, 60)}</small>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** One text file, saved as it is typed. */
export function FileWindow() {
  const { save, dispatch } = useTeamdex();
  const { to } = usePlace();
  const [sure, setSure] = useState(false);
  const id = to.split('?')[0]?.split('/')[2];
  const file = save.files.find((f) => f.id === id);
  if (!file) return null;
  const write = (part: Partial<File>) => {
    const files = save.files.map((f) => (f === file ? { ...file, ...part, changed: Date.now() } : f));
    dispatch({ type: 'set', part: { files } });
  };
  return (
    <div className="app editor">
      <div className="row">
        <input
          aria-label="Name"
          maxLength={80}
          value={file.name}
          onChange={(e) => {
            if (e.target.value !== '') write({ name: e.target.value });
          }}
        />
        <button
          type="button"
          onClick={() => {
            if (sure) dispatch({ type: 'set', part: { files: save.files.filter((f) => f !== file) } });
            else setSure(true);
          }}
          onBlur={() => {
            setSure(false);
          }}
        >
          {sure ? 'Really delete' : 'Delete'}
        </button>
      </div>
      <textarea
        aria-label="Text"
        maxLength={20000}
        value={file.text}
        onChange={(e) => {
          write({ text: e.target.value });
        }}
      />
    </div>
  );
}
