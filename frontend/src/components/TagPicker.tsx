import { useState } from 'react';
import { Box, Button, Chip, FormHelperText, TextField, Typography } from '@mui/material';
import { Add as AddIcon, Check as CheckIcon } from '@mui/icons-material';
import { apiErrorMessage } from '../lib/api';
import { validateTagName, type Tag } from '../lib/profileApi';

interface Props {
  label: string;
  hint: string;
  options: Tag[];
  selected: number[];
  onChange: (ids: number[]) => void;
  /** Adds a custom tag (or finds the existing one) and selects it. */
  onCreate: (name: string) => Promise<void>;
  error?: string;
}

/** US-05 AC1: pick tags from the shared list by toggling chips, or add your own. */
export default function TagPicker({ label, hint, options, selected, onChange, onCreate, error }: Props) {
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [addError, setAddError] = useState('');
  const [saving, setSaving] = useState(false);

  const toggle = (id: number) =>
    onChange(selected.includes(id) ? selected.filter((s) => s !== id) : [...selected, id]);

  function closeInput() {
    setAdding(false);
    setName('');
    setAddError('');
  }

  async function addCustom() {
    const problem = validateTagName(name);
    if (problem) {
      setAddError(problem);
      return;
    }
    setSaving(true);
    try {
      await onCreate(name);
      closeInput();
    } catch (err) {
      setAddError(apiErrorMessage(err, 'Could not add this tag. Please try again.'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Box>
      <Typography variant="subtitle2">{label}</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1.25 }}>
        {hint}
      </Typography>
      <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', alignItems: 'center' }}>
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
        {!adding && (
          <Chip
            label="Custom tag"
            icon={<AddIcon />}
            aria-label={`Add a custom tag to ${label.replace(/\W/g, '')}`}
            variant="outlined"
            onClick={() => setAdding(true)}
            sx={{ borderStyle: 'dashed' }}
          />
        )}
      </Box>

      {adding && (
        <Box sx={{ display: 'flex', gap: 1, alignItems: 'flex-start', mt: 1.5, maxWidth: 420 }}>
          <TextField
            size="small"
            autoFocus
            fullWidth
            placeholder={`Add your own ${label.replace(/\W/g, '').toLowerCase()}`}
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setAddError('');
            }}
            onKeyDown={(e) => {
              // Enter adds without submitting the whole profile form; Escape cancels.
              if (e.key === 'Enter') {
                e.preventDefault();
                void addCustom();
              }
              if (e.key === 'Escape') closeInput();
            }}
            error={!!addError}
            helperText={addError || ' '}
            slotProps={{ htmlInput: { maxLength: 50 } }}
          />
          <Button variant="contained" onClick={addCustom} disabled={saving}>
            Add
          </Button>
          <Button variant="text" onClick={closeInput}>
            Cancel
          </Button>
        </Box>
      )}

      {error && <FormHelperText error>{error}</FormHelperText>}
    </Box>
  );
}
