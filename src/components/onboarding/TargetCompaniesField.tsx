import { useState } from 'react';
import { SUGGESTED_COMPANIES } from '../../constants/prepos.ts';

interface TargetCompaniesFieldProps {
  companies: string[];
  error?: string;
  onChange: (updated: string[]) => void;
}

/**
 * Interactive company selector allowing manual entry, quick-add suggestions, and removal.
 */
export function TargetCompaniesField({ companies, error, onChange }: TargetCompaniesFieldProps) {
  const [companyInput, setCompanyInput] = useState('');

  const addCompany = (companyName: string) => {
    const cleaned = companyName.trim();
    if (!cleaned) return;
    if (companies.some((c) => c.toLowerCase() === cleaned.toLowerCase())) {
      setCompanyInput('');
      return;
    }
    onChange([...companies, cleaned]);
    setCompanyInput('');
  };

  const removeCompany = (companyName: string) => {
    onChange(companies.filter((c) => c !== companyName));
  };

  const errorId = 'error-targetCompanies';

  return (
    <div id="field-targetCompanies">
      <label htmlFor="company-input" className="block text-sm font-medium text-slate-900 mb-1.5">
        Target Product Companies{' '}
        <span className="text-red-600" aria-hidden="true">
          *
        </span>
      </label>
      <div className="flex gap-2">
        <input
          id="company-input"
          type="text"
          value={companyInput}
          onChange={(e) => setCompanyInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              addCompany(companyInput);
            }
          }}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : undefined}
          placeholder="Type a company and press Add"
          className="flex-1 min-h-[44px] rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-500 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
        />
        <button
          type="button"
          onClick={() => addCompany(companyInput)}
          className="min-h-[44px] px-4 py-2 rounded-lg border border-slate-300 bg-white text-slate-800 text-sm font-medium hover:bg-slate-50 transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
        >
          Add
        </button>
      </div>

      {companies.length > 0 && (
        <div className="flex flex-wrap gap-2 mt-2.5">
          {companies.map((company) => (
            <button
              key={company}
              type="button"
              onClick={() => removeCompany(company)}
              aria-label={`Remove ${company}`}
              className="inline-flex items-center gap-1.5 min-h-[34px] px-3 py-1 rounded-md border border-slate-300 bg-slate-50 text-xs font-medium text-slate-800 hover:bg-red-50 hover:border-red-200 hover:text-red-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              <span>{company}</span>
              <span aria-hidden="true" className="text-slate-600">
                ×
              </span>
            </button>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-1.5 mt-2">
        <span className="text-xs text-slate-600 mr-1">Quick add:</span>
        {SUGGESTED_COMPANIES.filter((c) => !companies.includes(c)).map((company) => (
          <button
            key={company}
            type="button"
            onClick={() => addCompany(company)}
            className="min-h-[30px] px-2.5 py-1 rounded-md text-xs text-slate-600 border border-dashed border-slate-300 hover:border-blue-400 hover:text-blue-700 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            + {company}
          </button>
        ))}
      </div>
      {error && (
        <p id={errorId} role="alert" className="text-xs text-red-700 mt-1">
          {error}
        </p>
      )}
    </div>
  );
}
