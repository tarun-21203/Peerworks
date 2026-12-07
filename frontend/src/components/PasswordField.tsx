import { useState } from 'react';
import { IconButton, InputAdornment, TextField } from '@mui/material';
import { Visibility, VisibilityOff } from '@mui/icons-material';

/** Password field with a show/hide eye toggle. */
export default function PasswordField({
  label,
  value,
  onChange,
  autoComplete,
  required = true,
  helperText,
  fullWidth,
  error,
  onBlur,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete?: string;
  required?: boolean;
  helperText?: string;
  fullWidth?: boolean;
  /** Shows the field in red; the message goes in helperText. */
  error?: boolean;
  onBlur?: () => void;
}) {
  const [showPassword, setShowPassword] = useState(false);

  return (
    <TextField
      label={label}
      type={showPassword ? 'text' : 'password'}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      required={required}
      autoComplete={autoComplete}
      helperText={helperText}
      fullWidth={fullWidth}
      error={error}
      onBlur={onBlur}
      slotProps={{
        input: {
          endAdornment: (
            <InputAdornment position="end">
              <IconButton
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                onClick={() => setShowPassword((v) => !v)}
                edge="end"
                // Skipped by Tab so the keyboard goes from the password to the next field or button.
                tabIndex={-1}
              >
                {showPassword ? <VisibilityOff /> : <Visibility />}
              </IconButton>
            </InputAdornment>
          ),
        },
      }}
    />
  );
}
