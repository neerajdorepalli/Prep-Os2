import { useState } from 'react';
import { Trash2 } from 'lucide-react';

interface ProjectsDoneFieldProps {
  projectsDone: string[];
  onChange: (updated: string[]) => void;
}

/**
 * Optional onboarding list allowing students to record previously completed projects.
 */
export function ProjectsDoneField({ projectsDone, onChange }: ProjectsDoneFieldProps) {
  const [projectInput, setProjectInput] = useState('');

  const addProject = () => {
    const cleaned = projectInput.trim();
    if (!cleaned) return;
    onChange([...projectsDone, cleaned]);
    setProjectInput('');
  };

  const removeProject = (index: number) => {
    onChange(projectsDone.filter((_, i) => i !== index));
  };

  return (
    <div>
      <label htmlFor="project-input" className="block text-sm font-medium text-slate-900 mb-1.5">
        Projects Done So Far <span className="text-slate-500 font-normal">(optional)</span>
      </label>
      <div className="flex gap-2">
        <input
          id="project-input"
          type="text"
          value={projectInput}
          onChange={(e) => setProjectInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              addProject();
            }
          }}
          placeholder="e.g. Library Management App (React + Express)"
          className="flex-1 min-h-[44px] rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-500 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
        />
        <button
          type="button"
          onClick={addProject}
          className="min-h-[44px] px-4 py-2 rounded-lg border border-slate-300 bg-white text-slate-800 text-sm font-medium hover:bg-slate-50 transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
        >
          Add
        </button>
      </div>

      {projectsDone.length > 0 && (
        <ul className="mt-2.5 space-y-1.5">
          {projectsDone.map((proj, idx) => (
            <li
              key={`${proj}-${idx}`}
              className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800"
            >
              <span className="truncate">{proj}</span>
              <button
                type="button"
                onClick={() => removeProject(idx)}
                aria-label={`Remove project ${proj}`}
                className="min-h-[32px] min-w-[32px] flex items-center justify-center rounded text-slate-500 hover:text-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
