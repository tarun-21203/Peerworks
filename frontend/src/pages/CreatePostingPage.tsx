import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  FormControl,
  FormHelperText,
  InputAdornment,
  InputLabel,
  MenuItem,
  Select,
  TextField,
  Typography,
} from '@mui/material';
import Layout from '../components/Layout';
import { postingService } from '../services/postingService';
import type { CommitmentType } from '../types';

/**
 * US-07 Create a Posting. Form layout adapted from Tarun's UI-only page on feature/auth,
 * with fields matched to POST /api/v1/postings. The API owns the required-field rules:
 * the form sends whatever was typed and shows each `fieldErrors` message under its field.
 */
const DOMAIN_OPTIONS = ['Software', 'Data Science', 'Design', 'Research', 'Tutoring'];
const COMMITMENT_OPTIONS: { label: string; value: CommitmentType }[] = [
  { label: 'Part-time', value: 'PART_TIME' },
  { label: 'Flexible', value: 'FLEXIBLE' },
  { label: 'One-time', value: 'ONE_TIME' },
];

type FieldName =
  | 'title'
  | 'description'
  | 'skillNeeded'
  | 'domain'
  | 'timeCommitment'
  | 'commitmentType'
  | 'compensation';

type FieldErrors = Partial<Record<FieldName, string>>;

export default function CreatePostingPage() {
  const navigate = useNavigate();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [skillNeeded, setSkillNeeded] = useState('');
  const [domain, setDomain] = useState('');
  const [timeCommitment, setTimeCommitment] = useState('');
  const [commitmentType, setCommitmentType] = useState<CommitmentType>('PART_TIME');
  const [compensation, setCompensation] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setFieldErrors({});
    setFormError('');
    try {
      const created = await postingService.createPosting({
        title,
        description,
        skillNeeded,
        domain,
        timeCommitment,
        commitmentType,
        compensation: compensation === '' ? null : Number(compensation),
      });
      navigate(`/postings/${created.id}`);
    } catch (error) {
      if (axios.isAxiosError(error) && error.response?.data?.fieldErrors) {
        setFieldErrors(error.response.data.fieldErrors);
        setFormError('Please fill in the highlighted fields.');
      } else if (axios.isAxiosError(error) && typeof error.response?.data?.message === 'string') {
        setFormError(error.response.data.message);
      } else {
        setFormError('Could not publish the posting. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  // Typing in a field clears its old error so the message doesn't linger.
  function clearError(field: FieldName) {
    setFieldErrors((prev) => ({ ...prev, [field]: undefined }));
  }

  return (
    <Layout>
      <Typography variant="h4" sx={{ fontWeight: 800, color: '#111827', mb: 1 }}>
        Create posting
      </Typography>
      <Typography sx={{ color: '#6B7280', mb: 3.5, maxWidth: 640 }}>
        Describe the task you need help with. Other students will see it on Home.
      </Typography>
      <Card sx={{ maxWidth: 760 }}>
        <CardContent sx={{ p: { xs: 3, md: 4 } }}>
          <Box
            component="form"
            noValidate
            onSubmit={onSubmit}
            sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}
          >
            {formError && <Alert severity="error">{formError}</Alert>}

            <Box>
              <Typography variant="subtitle1" sx={{ fontWeight: 700 }} gutterBottom>
                The task
              </Typography>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <TextField
                  label="Title"
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    clearError('title');
                  }}
                  required
                  fullWidth
                  placeholder="e.g. Help building a personal portfolio website"
                  error={!!fieldErrors.title}
                  helperText={fieldErrors.title}
                />
                <TextField
                  label="Description"
                  value={description}
                  onChange={(e) => {
                    setDescription(e.target.value);
                    clearError('description');
                  }}
                  required
                  multiline
                  rows={5}
                  fullWidth
                  error={!!fieldErrors.description}
                  helperText={fieldErrors.description}
                />
                <TextField
                  label="Skill needed"
                  value={skillNeeded}
                  onChange={(e) => {
                    setSkillNeeded(e.target.value);
                    clearError('skillNeeded');
                  }}
                  required
                  fullWidth
                  placeholder="e.g. React, Python, Figma"
                  error={!!fieldErrors.skillNeeded}
                  helperText={fieldErrors.skillNeeded}
                />
                <FormControl fullWidth required error={!!fieldErrors.domain}>
                  <InputLabel id="domain-label">Domain</InputLabel>
                  <Select
                    labelId="domain-label"
                    value={domain}
                    label="Domain"
                    onChange={(e) => {
                      setDomain(e.target.value);
                      clearError('domain');
                    }}
                  >
                    {DOMAIN_OPTIONS.map((d) => (
                      <MenuItem key={d} value={d}>
                        {d}
                      </MenuItem>
                    ))}
                  </Select>
                  {fieldErrors.domain && <FormHelperText>{fieldErrors.domain}</FormHelperText>}
                </FormControl>
              </Box>
            </Box>

            <Box>
              <Typography variant="subtitle1" sx={{ fontWeight: 700 }} gutterBottom>
                Pay &amp; schedule
              </Typography>
              <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
                <TextField
                  label="Time commitment"
                  value={timeCommitment}
                  onChange={(e) => {
                    setTimeCommitment(e.target.value);
                    clearError('timeCommitment');
                  }}
                  required
                  placeholder="e.g. 5 hrs/week"
                  error={!!fieldErrors.timeCommitment}
                  helperText={fieldErrors.timeCommitment}
                  sx={{ flex: 1, minWidth: 200 }}
                />
                <TextField
                  label="Compensation (per hour)"
                  type="number"
                  value={compensation}
                  onChange={(e) => {
                    setCompensation(e.target.value);
                    clearError('compensation');
                  }}
                  required
                  error={!!fieldErrors.compensation}
                  helperText={fieldErrors.compensation}
                  slotProps={{
                    input: { startAdornment: <InputAdornment position="start">$</InputAdornment> },
                    htmlInput: { min: 0, step: '0.01' },
                  }}
                  sx={{ flex: 1, minWidth: 200 }}
                />
              </Box>
              <FormControl fullWidth sx={{ mt: 2 }} error={!!fieldErrors.commitmentType}>
                <InputLabel id="commitment-label">Commitment type</InputLabel>
                <Select
                  labelId="commitment-label"
                  value={commitmentType}
                  label="Commitment type"
                  onChange={(e) => setCommitmentType(e.target.value as CommitmentType)}
                >
                  {COMMITMENT_OPTIONS.map((opt) => (
                    <MenuItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </MenuItem>
                  ))}
                </Select>
                {fieldErrors.commitmentType && (
                  <FormHelperText>{fieldErrors.commitmentType}</FormHelperText>
                )}
              </FormControl>
            </Box>

            <Box
              sx={{
                display: 'flex',
                gap: 1.5,
                pt: 2,
                borderTop: '1px solid',
                borderColor: 'divider',
                justifyContent: 'flex-end',
              }}
            >
              <Button type="button" variant="text" onClick={() => navigate('/')}>
                Cancel
              </Button>
              <Button type="submit" variant="contained" size="large" disabled={submitting}>
                {submitting ? 'Publishing…' : 'Publish posting'}
              </Button>
            </Box>
          </Box>
        </CardContent>
      </Card>
    </Layout>
  );
}
