import { useState } from 'react';
import { Alert, Box, Button, TextField, Typography } from '@mui/material';
import TagPicker from './TagPicker';
import { apiErrorMessage } from '../lib/api';
import { addCustomTag, validateProfile, type ProfileInput, type TagOptions } from '../lib/profileApi';

interface Props {
  initial: ProfileInput;
  tags: TagOptions;
  submitLabel: string;
  onSubmit: (input: ProfileInput) => Promise<void>;
  onCancel?: () => void;
}

const BIO_MAX = 500;

/** Shared create/edit form: the same required rules apply to both (US-04, US-06). */
export default function ProfileForm({ initial, tags, submitLabel, onSubmit, onCancel }: Props) {
  const [input, setInput] = useState(initial);
  const [options, setOptions] = useState(tags);
  const [errors, setErrors] = useState<ReturnType<typeof validateProfile>>({});
  const [serverError, setServerError] = useState('');
  const [saving, setSaving] = useState(false);

  const set = <K extends keyof ProfileInput>(key: K, value: ProfileInput[K]) =>
    setInput((prev) => ({ ...prev, [key]: value }));

  /** Creates (or reuses) a custom tag, shows it in the list and selects it. */
  async function createTag(kind: keyof TagOptions, name: string) {
    const tag = await addCustomTag(kind, name);
    setOptions((prev) => ({
      ...prev,
      [kind]: prev[kind].some((t) => t.id === tag.id)
        ? prev[kind]
        : [...prev[kind], tag].sort((a, b) => a.name.localeCompare(b.name)),
    }));
    const key = kind === 'interests' ? 'interestIds' : 'skillIds';
    setInput((prev) => (prev[key].includes(tag.id) ? prev : { ...prev, [key]: [...prev[key], tag.id] }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const found = validateProfile(input);
    setErrors(found);
    setServerError('');
    if (Object.keys(found).length > 0) return; // AC2: name what's missing, save nothing

    setSaving(true);
    try {
      await onSubmit(input);
    } catch (err) {
      setServerError(apiErrorMessage(err, 'Could not save your profile. Please try again.'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Box component="form" noValidate onSubmit={handleSubmit} sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      {serverError && <Alert severity="error">{serverError}</Alert>}

      <Box>
        <Typography variant="subtitle1" gutterBottom>
          About you
        </Typography>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <TextField
            label="Full name"
            value={input.name}
            onChange={(e) => set('name', e.target.value)}
            required
            fullWidth
            error={!!errors.name}
            helperText={errors.name}
          />
          <TextField
            label="Department"
            value={input.department}
            onChange={(e) => set('department', e.target.value)}
            required
            fullWidth
            placeholder="e.g. Computer Science"
            error={!!errors.department}
            helperText={errors.department}
          />
          <TextField
            label="Bio (optional)"
            value={input.bio}
            onChange={(e) => set('bio', e.target.value)}
            multiline
            rows={4}
            fullWidth
            slotProps={{ htmlInput: { maxLength: BIO_MAX } }}
            helperText={`${input.bio.length} / ${BIO_MAX}`}
          />
        </Box>
      </Box>

      <TagPicker
        label="Interests *"
        hint="Pick at least one, or add your own. Postings are matched to you using these."
        options={options.interests}
        selected={input.interestIds}
        onChange={(ids) => set('interestIds', ids)}
        onCreate={(name) => createTag('interests', name)}
        error={errors.interestIds}
      />
      <TagPicker
        label="Skills"
        hint="Optional. Skills you can offer other students; add your own if it is missing."
        options={options.skills}
        selected={input.skillIds}
        onChange={(ids) => set('skillIds', ids)}
        onCreate={(name) => createTag('skills', name)}
      />

      <Box sx={{ display: 'flex', gap: 1.5, pt: 2, borderTop: '1px solid', borderColor: 'divider', justifyContent: 'flex-end' }}>
        {onCancel && (
          <Button type="button" variant="text" onClick={onCancel}>
            Cancel
          </Button>
        )}
        <Button type="submit" variant="contained" size="large" disabled={saving}>
          {saving ? 'Saving…' : submitLabel}
        </Button>
      </Box>
    </Box>
  );
}
