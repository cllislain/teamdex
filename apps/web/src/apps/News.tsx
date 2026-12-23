import { NEWS } from '../news.ts';
import { Link } from '../router.tsx';

/** What the last update brought. */
export function News() {
  return (
    <div className="app">
      <dl className="guide news">
        {NEWS.items.map(({ name, text, go }) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>
              {text}
              {go && (
                <Link to={go.to} className="button">
                  {go.label}
                </Link>
              )}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
