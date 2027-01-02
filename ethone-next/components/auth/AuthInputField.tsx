"use client";

import { forwardRef, type InputHTMLAttributes, type ReactNode } from "react";

export interface AuthInputFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  rightElement?: ReactNode;
  error?: string | null;
}

const AuthInputField = forwardRef<HTMLInputElement, AuthInputFieldProps>(
  ({ label, rightElement, error, className = "", id, ...props }, ref) => (
    <div className="auth-field" data-invalid={Boolean(error)}>
      <div className="auth-field__row">
        <label htmlFor={id}>{label}</label>
        <input id={id} ref={ref} className={className} aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-error` : undefined} {...props} />
        {rightElement && <div className="auth-field__end">{rightElement}</div>}
      </div>
      {error && (
        <p id={`${id}-error`} className="auth-field__error">
          {error}
        </p>
      )}
    </div>
  )
);

AuthInputField.displayName = "AuthInputField";

export default AuthInputField;
