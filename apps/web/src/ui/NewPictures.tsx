import { useState } from 'react';
import { getPictures, type Got } from '../api.ts';

const WHY: Readonly<Record<'no-git' | 'no-copy', string>> = {
  'no-git': 'Git is not on this PC, and it does the fetching.',
  'no-copy': 'The picture folder was not cloned from GitHub, so it cannot be updated from here.',
};
function told(got: Got): string {
  if (got.state === 'failed') return got.why === 'git' ? `Git could not do it. ${got.said ?? ''}` : WHY[got.why];
  if (got.state === 'same') return 'You have the newest pictures.';
  if (got.portraits === 0) return 'The pictures are up to date now. No new costumes among them.';
  return `${got.portraits} new ${got.portraits === 1 ? 'costume' : 'costumes'}.`;
}

/** Brings the picture folder up to date, so new costumes show up. */
export function NewPictures() {
  const [state, setState] = useState<'rest' | 'busy' | 'lost' | Got>('rest');
  const got = typeof state === 'object' ? state : null;
  return (
    <>
      <p>
        They come from the folder beside teamdex. This brings in what its GitHub page has added since, and nothing else.
      </p>
      <div className="row">
        <button
          type="button"
          disabled={state === 'busy'}
          onClick={() => {
            setState('busy');
            getPictures()
              .then(setState)
              .catch(() => {
                setState('lost');
              });
          }}
        >
          {state === 'busy' ? 'Looking' : 'Get new pictures'}
        </button>
        <span role="status" className={got?.state === 'failed' || state === 'lost' ? 'bad' : undefined}>
          {state === 'busy' && 'This can take a few minutes. You can go on meanwhile.'}
          {state === 'lost' && 'teamdex did not answer. Is it still running?'}
          {got && told(got)}
        </span>
        {got?.state === 'new' && (
          <button
            type="button"
            className="main"
            onClick={() => {
              location.reload();
            }}
          >
            Show them
          </button>
        )}
      </div>
    </>
  );
}
