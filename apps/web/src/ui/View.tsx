import { useTeamdex } from '../context.ts';

const VIEWS = [
  ['grid', 'Grid'],
  ['details', 'Details'],
] as const;
export type View = (typeof VIEWS)[number][0];

/** How an app shows its list. Kept per app, so it is the same the next time. */
export function useView(app: string, usual: View): View {
  const { views } = useTeamdex().save.desk;
  return views?.[app] ?? usual;
}

export function ViewChoice({ app, view }: { app: string; view: View }) {
  const { save, dispatch } = useTeamdex();
  return (
    <div className="choice" role="group" aria-label="View">
      {VIEWS.map(([value, name]) => (
        <button
          key={value}
          type="button"
          aria-pressed={view === value}
          onClick={() => {
            dispatch({ type: 'desk', part: { views: { ...save.desk.views, [app]: value } } });
          }}
        >
          {name}
        </button>
      ))}
    </div>
  );
}
