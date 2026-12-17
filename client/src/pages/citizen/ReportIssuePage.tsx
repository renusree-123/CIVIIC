import { type ChangeEvent, type FormEvent, useCallback, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../../components/Button';
import { ErrorMessage } from '../../components/ErrorMessage';
import { Input } from '../../components/Input';
import { LocationPickerMap } from '../../components/LocationPickerMap';
import { ApiError, createIssueRequest } from '../../services/api';
import {
  ISSUE_CATEGORY_OPTIONS,
  ISSUE_PRIORITY_OPTIONS,
  type IssueCategory,
  type IssuePriority,
} from '../../types/issues';

const MAX_IMAGES = 5;

export function ReportIssuePage() {
  const navigate = useNavigate();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<IssueCategory>('roads');
  const [priority, setPriority] = useState<IssuePriority>('medium');
  const [address, setAddress] = useState('');
  const [ward, setWard] = useState('');
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    setError(null);
    const files = Array.from(event.target.files ?? []);
    if (files.length > MAX_IMAGES) {
      setError(`You can upload at most ${MAX_IMAGES} images per issue.`);
      event.target.value = '';
      setSelectedFiles([]);
      return;
    }
    setSelectedFiles(files);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (
      !title.trim() ||
      !description.trim() ||
      !address.trim() ||
      !latitude.trim() ||
      !longitude.trim()
    ) {
      setError(
        'Please fill in title, description, address, latitude, and longitude.',
      );
      return;
    }

    const parsedLat = Number(latitude.trim());
    const parsedLng = Number(longitude.trim());
    if (
      !Number.isFinite(parsedLat) ||
      parsedLat < -90 ||
      parsedLat > 90 ||
      !Number.isFinite(parsedLng) ||
      parsedLng < -180 ||
      parsedLng > 180
    ) {
      setError(
        'Coordinates must be valid numbers: latitude (-90 to 90) and longitude (-180 to 180).',
      );
      return;
    }

    if (selectedFiles.length > MAX_IMAGES) {
      setError(`You can upload at most ${MAX_IMAGES} images per issue.`);
      return;
    }

    const formData = new FormData();
    formData.append('title', title.trim());
    formData.append('description', description.trim());
    formData.append('category', category);
    formData.append('priority', priority);
    formData.append('address', address.trim());
    if (ward.trim()) {
      formData.append('ward', ward.trim());
    }
    formData.append('latitude', latitude.trim());
    formData.append('longitude', longitude.trim());

    for (const file of selectedFiles) {
      formData.append('images', file);
    }

    setIsSubmitting(true);
    try {
      const { issue } = await createIssueRequest(formData);
      navigate(`/issues/${issue.id}`);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Unable to submit your issue right now. Please try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  const handleMapLocationSelect = useCallback(
    (selection: {
      latitude: string;
      longitude: string;
      address?: string;
      ward?: string;
    }) => {
      setLatitude(selection.latitude);
      setLongitude(selection.longitude);
      if (selection.address) {
        setAddress(selection.address);
      }
      if (selection.ward) {
        setWard(selection.ward);
      }
    },
    [],
  );

  return (
    <main className="p-6 sm:p-8">
      <div className="max-w-3xl space-y-6">
        <header className="border-b border-slate-200 pb-5">
          <h1 className="text-2xl font-bold text-slate-900">
            Report a Civic Issue
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Provide clear details, location coordinates, and optional photos so
            municipal departments can investigate.
          </p>
        </header>

        <form
          onSubmit={handleSubmit}
          className="space-y-6 rounded-xl border border-slate-200 bg-white p-6 shadow-xs"
          noValidate
        >
          <ErrorMessage title="Submission failed" message={error} />

          <Input
            label="Issue Title"
            name="title"
            placeholder="e.g., Large pothole near Central Market gate"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />

          <div className="space-y-1.5">
            <label
              htmlFor="issue-description"
              className="block text-sm font-medium text-slate-700"
            >
              Description
            </label>
            <textarea
              id="issue-description"
              name="description"
              rows={4}
              placeholder="Describe the issue, severity, and any safety hazards..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-xs placeholder:text-slate-400 focus:border-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-200"
              required
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor="issue-category"
                className="block text-sm font-medium text-slate-700"
              >
                Category
              </label>
              <select
                id="issue-category"
                name="category"
                value={category}
                onChange={(e) => setCategory(e.target.value as IssueCategory)}
                className="block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-xs focus:border-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-200"
              >
                {ISSUE_CATEGORY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="issue-priority"
                className="block text-sm font-medium text-slate-700"
              >
                Priority
              </label>
              <select
                id="issue-priority"
                name="priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value as IssuePriority)}
                className="block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-xs focus:border-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-200"
              >
                {ISSUE_PRIORITY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-4 rounded-lg border border-slate-200 bg-slate-50/60 p-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-800">
                Location Details
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Pin the issue on the map, use your current location, or enter
                the street address and coordinates manually.
              </p>
            </div>

            <LocationPickerMap
              latitude={latitude}
              longitude={longitude}
              onLocationSelect={handleMapLocationSelect}
            />

            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Street Address"
                name="address"
                placeholder="14 Central Market Road"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                required
              />
              <Input
                label="Ward / Locality (optional)"
                name="ward"
                placeholder="Ward 7"
                value={ward}
                onChange={(e) => setWard(e.target.value)}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Latitude"
                name="latitude"
                type="number"
                step="any"
                placeholder="12.9716"
                value={latitude}
                onChange={(e) => setLatitude(e.target.value)}
                required
              />
              <Input
                label="Longitude"
                name="longitude"
                type="number"
                step="any"
                placeholder="77.5946"
                value={longitude}
                onChange={(e) => setLongitude(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="space-y-2">
            <label
              htmlFor="issue-images"
              className="block text-sm font-medium text-slate-700"
            >
              Evidence Photos (up to 5 images: JPG, PNG, WebP)
            </label>
            <input
              id="issue-images"
              name="images"
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp"
              onChange={handleFileChange}
              className="block w-full text-sm text-slate-600 file:mr-4 file:rounded-lg file:border-0 file:bg-sky-50 file:px-4 file:py-2 file:text-sm file:font-semibold file:text-sky-700 hover:file:bg-sky-100"
            />
            {selectedFiles.length > 0 && (
              <p className="text-xs text-slate-600">
                {selectedFiles.length} image
                {selectedFiles.length === 1 ? '' : 's'} selected:{' '}
                {selectedFiles.map((f) => f.name).join(', ')}
              </p>
            )}
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => navigate('/dashboard/citizen')}
            >
              Cancel
            </Button>
            <Button type="submit" isLoading={isSubmitting}>
              Submit Issue
            </Button>
          </div>
        </form>
      </div>
    </main>
  );
}
