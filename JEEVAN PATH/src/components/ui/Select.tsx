import React from 'react';

export interface SelectOption {
  value: string;
  label: string;
}

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
  icon?: React.ReactNode;
  options: SelectOption[];
  placeholderOption?: string;
}

export const Select: React.FC<SelectProps> = ({
  label,
  error,
  icon,
  options,
  placeholderOption,
  id,
  className = '',
  ...rest
}) => {
  const selectId = id || (label ? `select-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}` : undefined);

  return (
    <div className="field">
      {label && (
        <label htmlFor={selectId} className="field__label">
          {label}
        </label>
      )}
      <div className="field__control-wrap">
        {icon && <span className="field__icon" aria-hidden="true">{icon}</span>}
        <select
          id={selectId}
          className={[
            'field__select',
            icon ? 'field__select--with-icon' : '',
            error ? 'field__select--error' : '',
            className,
          ]
            .filter(Boolean)
            .join(' ')}
          aria-invalid={Boolean(error)}
          {...rest}
        >
          {placeholderOption && <option value="">{placeholderOption}</option>}
          {options.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>
      {error && (
        <span className="field__error" role="alert">
          {error}
        </span>
      )}
    </div>
  );
};
