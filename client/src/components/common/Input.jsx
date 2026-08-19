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
  ...props
}) => {
  return (
    <div className={`flex flex-col gap-1.5 w-full ${className}`.trim()}>
      {label && (
        <label htmlFor={name} className="text-xs font-semibold text-slate-700">
          {label} {required && <span className="text-rose-500">*</span>}
        </label>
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
        className={`w-full rounded-lg border px-3 py-2 text-xs sm:text-sm text-slate-900 transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500/20 ${error ? 'border-rose-400 focus:ring-rose-300' : 'border-slate-300'} ${disabled ? 'bg-slate-100 cursor-not-allowed' : 'bg-white'}`.trim()}
        {...props}
      />
      {error && <span className="text-xs text-rose-500 font-medium">{error}</span>}
    </div>
  );
};

export default Input;