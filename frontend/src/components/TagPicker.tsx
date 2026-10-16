import { Box, Chip, FormHelperText, Typography } from '@mui/material';
import { Check as CheckIcon } from '@mui/icons-material';
import type { Tag } from '../lib/profileApi';

interface Props {
  label: string;
  hint: string;
  options: Tag[];
  selected: number[];
  onChange: (ids: number[]) => void;
  error?: string;
}

/** US-05 AC1: pick tags from the shared list by toggling chips. */
export default function TagPicker({ label, hint, options, selected, onChange, error }: Props) {
  const toggle = (id: number) =>
    onChange(selected.includes(id) ? selected.filter((s) => s !== id) : [...selected, id]);

  return (
    <Box>
      <Typography variant="subtitle2">{label}</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1.25 }}>
        {hint}
      </Typography>
      <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
        {options.map((tag) => {
          const on = selected.includes(tag.id);
          return (
            <Chip
              key={tag.id}
              label={tag.name}
              icon={on ? <CheckIcon /> : undefined}
              color={on ? 'primary' : 'default'}
              variant={on ? 'filled' : 'outlined'}
              onClick={() => toggle(tag.id)}
              aria-pressed={on}
            />
          );
        })}
      </Box>
      {error && <FormHelperText error>{error}</FormHelperText>}
    </Box>
  );
}
