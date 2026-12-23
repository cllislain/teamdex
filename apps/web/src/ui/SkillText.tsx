import { Buffs } from './Buffs.tsx';
import { levelNote, linesAt, TARGETS, type Skill } from '@teamdex/game-brown-dust-2';

/** What a skill does at a level, one line per effect. */
export function SkillText({ skill, level, note = true }: { skill: Skill; level: number; note?: boolean }) {
  return (
    <div className="skill">
      <ul className="lines">
        {linesAt(skill, level).map((line, i) => (
          // Two effects can read the same, and the list never changes order.
          <li key={i}>{line}</li>
        ))}
      </ul>
      {skill.gives && <Buffs ids={skill.gives} />}
      {note && (
        <p className="muted">
          {TARGETS[skill.target]}
          {skill.chain !== undefined && `. ${skill.chain} ${skill.chain === 1 ? 'chain' : 'chains'}`}
          {skill.before === true && '. Cast before turn 1'}. {levelNote(skill, level)}.
        </p>
      )}
    </div>
  );
}
