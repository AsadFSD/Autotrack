import React from 'react';

const Input = ({
  type = 'text',
  name,
  value,
  onChange,
  placeholder,
  label,
  error,
  required = false,
  disabled = false,
  className = '',
  leftIcon = null,
  rightAction = null,
  ...props
}) => {
  return (
    <div className={`flex flex-col gap-1.5 w-full ${className}`.trim()}>
      {label && (
        <label htmlFor={name} className="text-xs font-semibold text-slate-700 flex items-center justify-between">
          <span>{label} {required && <span className="text-rose-500">*</span>}</span>
        </label>
      )}
      <div className="relative flex items-center w-full">
        {leftIcon && (
          <div className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none flex items-center">
            {leftIcon}
          </div>
        )}
        <input
          id={name}
          type={type}
          name={name}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          required={required}
          disabled={disabled}
          className={`w-full rounded-xl border py-2.5 text-xs sm:text-sm text-slate-900 transition-all focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 ${leftIcon ? 'pl-9' : 'px-3.5'} ${rightAction ? 'pr-10' : 'px-3.5'} ${error ? 'border-rose-400 bg-rose-50/20 focus:ring-rose-300 focus:border-rose-500' : 'border-slate-200 hover:border-slate-300'} ${disabled ? 'bg-slate-100 cursor-not-allowed' : 'bg-white'}`.trim()}
          {...props}
        />
        {rightAction && (
          <div className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center">
            {rightAction}
          </div>
        )}
      </div>
      {error && <span className="text-xs text-rose-500 font-medium">{error}</span>}
    </div>
  );
};

export default Input;