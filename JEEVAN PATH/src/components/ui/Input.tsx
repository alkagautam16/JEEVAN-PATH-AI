import React from 'react';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  hint?: string;
  icon?: React.ReactNode;
}

export const Input: React.FC<InputProps> = ({
  label,
  error,
  hint,
  icon,
  id,
  className = '',
  ...rest
}) => {
  const inputId = id || (label ? `field-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}` : undefined);

  return (
    <div className="field">
      {label && (
        <label htmlFor={inputId} className="field__label">
          {label}
        </label>
      )}
      <div className="field__control-wrap">
        {icon && <span className="field__icon" aria-hidden="true">{icon}</span>}
        <input
          id={inputId}
          className={[
            'field__input',
            icon ? 'field__input--with-icon' : '',
            error ? 'field__input--error' : '',
            className,
          ]
            .filter(Boolean)
            .join(' ')}
          aria-invalid={Boolean(error)}
          aria-describedby={error && inputId ? `${inputId}-error` : undefined}
          {...rest}
        />
      </div>
      {error && (
        <span id={inputId ? `${inputId}-error` : undefined} className="field__error" role="alert">
          {error}
        </span>
      )}
      {!error && hint && <span className="field__hint">{hint}</span>}
    </div>
  );
};
