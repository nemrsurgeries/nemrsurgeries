"use client";

import { LAB_TESTS, type LabFieldId, type LabResults } from "@/lib/labs";

const CONTROL_CLASS =
  "w-full min-w-0 px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-base sm:text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#16325c]";

export function LabResultsFields({
  values,
  onChange,
}: {
  values: LabResults;
  onChange: (id: LabFieldId, value: string) => void;
}) {
  return (
    <div className="px-4 py-3 grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4">
      {LAB_TESTS.map((test) => (
        <fieldset key={test.id} className="min-w-0">
          <legend className="text-sm font-semibold text-slate-800 mb-1.5">
            {test.name}
          </legend>
          <div
            className={`grid gap-2 ${
              test.fields.length === 3 ? "grid-cols-3" : "grid-cols-2"
            }`}
          >
            {test.fields.map((field) => (
              <label key={field.id} className="block min-w-0">
                <span className="block text-xs font-medium text-slate-600 mb-1 whitespace-nowrap">
                  {field.label}
                  {field.unit && (
                    <span className="font-normal text-slate-500">
                      {" "}
                      ({field.unit})
                    </span>
                  )}
                </span>
                {field.options ? (
                  <select
                    value={values[field.id]}
                    onChange={(e) => onChange(field.id, e.target.value)}
                    className={CONTROL_CLASS}
                  >
                    <option value="">Not done</option>
                    {field.options.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    maxLength={20}
                    value={values[field.id]}
                    onChange={(e) => onChange(field.id, e.target.value)}
                    className={CONTROL_CLASS}
                  />
                )}
              </label>
            ))}
          </div>
        </fieldset>
      ))}
    </div>
  );
}
