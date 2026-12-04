import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { SKILL_RATING_LABELS } from '../../constants/prepos.ts';
import type { SkillLevel, SkillRating } from '../../types/prepos.ts';

interface SkillsRatingFieldProps {
  skills: SkillRating[];
  error?: string;
  onChange: (updated: SkillRating[]) => void;
}

/**
 * Displays self-rated skills (1–5) and lets the student add or remove skills.
 */
export function SkillsRatingField({ skills, error, onChange }: SkillsRatingFieldProps) {
  const [skillInput, setSkillInput] = useState('');

  const setSkillRating = (skillName: string, rating: SkillLevel) => {
    onChange(skills.map((s) => (s.name === skillName ? { ...s, rating } : s)));
  };

  const addSkill = () => {
    const cleaned = skillInput.trim();
    if (!cleaned) return;
    if (skills.some((s) => s.name.toLowerCase() === cleaned.toLowerCase())) {
      setSkillInput('');
      return;
    }
    onChange([...skills, { name: cleaned, rating: 2 }]);
    setSkillInput('');
  };

  const removeSkill = (skillName: string) => {
    onChange(skills.filter((s) => s.name !== skillName));
  };

  return (
    <div id="field-skills">
      <div className="flex items-center justify-between mb-2">
        <span id="skills-group-label" className="text-sm font-medium text-slate-900">
          Current Skills (Rate 1–5){' '}
          <span className="text-red-600" aria-hidden="true">
            *
          </span>
        </span>
        <span className="text-xs text-slate-600">1 = Beginner · 5 = Interview Ready</span>
      </div>

      <div
        role="group"
        aria-labelledby="skills-group-label"
        className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden"
      >
        {skills.map((skill) => (
          <div
            key={skill.name}
            className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-3.5 py-3 bg-white"
          >
            <div className="flex items-center justify-between sm:justify-start gap-2 min-w-0">
              <span className="text-sm font-medium text-slate-900 truncate">{skill.name}</span>
              <span className="text-xs text-slate-600 shrink-0">
                · {SKILL_RATING_LABELS[skill.rating]}
              </span>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <div
                className="flex items-center gap-1"
                role="group"
                aria-label={`Rate ${skill.name}`}
              >
                {([1, 2, 3, 4, 5] as SkillLevel[]).map((level) => {
                  const selected = skill.rating === level;
                  return (
                    <button
                      key={level}
                      type="button"
                      onClick={() => setSkillRating(skill.name, level)}
                      aria-label={`${skill.name} rating ${level} of 5`}
                      aria-pressed={selected}
                      className={`min-h-[38px] min-w-[38px] sm:min-h-[34px] sm:min-w-[34px] rounded-md font-mono text-xs font-semibold tabular-nums border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                        selected
                          ? 'border-blue-600 bg-blue-600 text-white'
                          : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {level}
                    </button>
                  );
                })}
              </div>
              {skills.length > 1 && (
                <button
                  type="button"
                  onClick={() => removeSkill(skill.name)}
                  aria-label={`Remove skill ${skill.name}`}
                  className="min-h-[38px] min-w-[38px] sm:min-h-[34px] sm:min-w-[34px] flex items-center justify-center rounded-md text-slate-500 hover:text-red-700 hover:bg-red-50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      <div className="flex gap-2 mt-2.5">
        <label htmlFor="skill-input" className="sr-only">
          Add another skill
        </label>
        <input
          id="skill-input"
          type="text"
          value={skillInput}
          onChange={(e) => setSkillInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              addSkill();
            }
          }}
          placeholder="Add another skill (e.g. Docker, Python, GraphQL)"
          className="flex-1 min-h-[44px] rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-500 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
        />
        <button
          type="button"
          onClick={addSkill}
          className="inline-flex items-center gap-1 min-h-[44px] px-4 py-2 rounded-lg border border-slate-300 bg-white text-slate-800 text-sm font-medium hover:bg-slate-50 transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Add Skill</span>
        </button>
      </div>
      {error && (
        <p role="alert" className="text-xs text-red-700 mt-1">
          {error}
        </p>
      )}
    </div>
  );
}
