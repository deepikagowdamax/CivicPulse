import { useState, useEffect, type FormEvent } from 'react';
import { CheckCircle2, Copy, X } from 'lucide-react';
import {
  CATEGORY_CONFIG,
  PRIORITY_CONFIG,
  WARD_DEFINITIONS,
  type Grievance,
  type GrievanceCategory,
  type GrievancePriority,
  type NewGrievanceInput,
  type PhotoKey,
  type ValidationErrors,
} from '../types/grievance';
import { validateNewGrievance } from '../utils/grievanceLogic';

interface ReportIssueModalProps {
  open: boolean;
  isSignedIn: boolean;
  defaultReporterName: string;
  onClose: () => void;
  onSubmit: (input: NewGrievanceInput) => Promise<Grievance>;
  onSignIn: () => Promise<void>;
  onTrackCreated: (trackingCode: string) => void;
}

export function ReportIssueModal({
  open,
  isSignedIn,
  defaultReporterName,
  onClose,
  onSubmit,
  onSignIn,
  onTrackCreated,
}: ReportIssueModalProps) {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<GrievanceCategory>('pothole');
  const [priority, setPriority] = useState<GrievancePriority>('high');
  const [wardId, setWardId] = useState('ward-01');
  const [locationLabel, setLocationLabel] = useState('');
  const [description, setDescription] = useState('');
  const [reporterName, setReporterName] = useState(defaultReporterName);
  const [reporterPhone, setReporterPhone] = useState('');
  const [photoKey, setPhotoKey] = useState<PhotoKey>('pothole');
  const [errors, setErrors] = useState<ValidationErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [created, setCreated] = useState<Grievance | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (defaultReporterName && !reporterName) {
      setReporterName(defaultReporterName);
    }
  }, [defaultReporterName, reporterName]);

  useEffect(() => {
    if (open) {
      const handleKey = (e: KeyboardEvent) => {
        if (e.key === 'Escape') onClose();
      };
      window.addEventListener('keydown', handleKey);
      return () => window.removeEventListener('keydown', handleKey);
    }
  }, [open, onClose]);

  if (!open) return null;

  const handleCategoryChange = (next: GrievanceCategory) => {
    setCategory(next);
    if (next === 'pothole' || next === 'streetlight' || next === 'drainage' || next === 'waste') {
      setPhotoKey(next);
    } else {
      setPhotoKey('none');
    }
  };

  const resetForm = () => {
    setTitle('');
    setCategory('pothole');
    setPriority('high');
    setWardId('ward-01');
    setLocationLabel('');
    setDescription('');
    setReporterPhone('');
    setPhotoKey('pothole');
    setErrors({});
    setSubmitError('');
    setCreated(null);
    setCopied(false);
  };

  const handleClose = () => {
    resetForm();
    onClose();
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const input: NewGrievanceInput = {
      title,
      category,
      priority,
      wardId,
      locationLabel,
      description,
      reporterName,
      reporterPhone,
      photoKey,
    };
    const nextErrors = validateNewGrievance(input);
    setErrors(nextErrors);
    setSubmitError('');
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    try {
      const record = await onSubmit(input);
      setCreated(record);
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'Could not submit your complaint. Please try again.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyCode = async () => {
    if (!created) return;
    try {
      await navigator.clipboard.writeText(created.trackingCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-modal-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-2xl max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 sticky top-0 bg-white z-10">
          <h2 id="report-modal-title" className="text-lg font-semibold text-slate-900">
            {created ? 'Complaint Registered' : 'Report a Civic Issue'}
          </h2>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close report dialog"
            className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {created ? (
          <div className="p-6 sm:p-8 space-y-6">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-semibold text-slate-900">{created.title}</h3>
                <p className="text-sm text-slate-600 mt-1">
                  Assigned to <span className="font-medium text-slate-800">{created.department}</span> (
                  {created.assignedOfficer}) with a target SLA of {created.slaHours} hours.
                </p>
              </div>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-slate-500">Tracking ID</p>
                <p className="font-mono text-2xl font-semibold text-slate-900 tabular-nums mt-0.5">
                  {created.trackingCode}
                </p>
              </div>
              <button
                type="button"
                onClick={handleCopyCode}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer self-start sm:self-auto"
              >
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                {copied ? 'Copied' : 'Copy ID'}
              </button>
            </div>

            <p className="text-xs text-slate-500">
              {isSignedIn
                ? 'This complaint has been saved to the cloud grievance database and appears immediately in the public register.'
                : 'Saved in local preview mode on this device. Sign in with Google anytime to sync complaints to the live database.'}
            </p>

            <div className="flex flex-wrap items-center justify-end gap-3 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={resetForm}
                className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
              >
                Report another
              </button>
              <button
                type="button"
                onClick={() => {
                  const code = created.trackingCode;
                  handleClose();
                  onTrackCreated(code);
                }}
                className="px-4 py-2 text-sm font-medium text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF] cursor-pointer"
              >
                Track Status
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="p-6 space-y-5">
            {!isSignedIn && (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50 border border-slate-200 rounded-lg px-4 py-3 text-xs text-slate-700">
                <span>
                  Sign in with Google to save complaints to the cloud database, or continue to test in local preview.
                </span>
                <button
                  type="button"
                  onClick={onSignIn}
                  className="px-3 py-1.5 font-medium text-[#1D4ED8] bg-white border border-slate-300 rounded-md hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Sign in
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="report-category" className="block text-sm font-medium text-slate-800 mb-1.5">
                  Category
                </label>
                <select
                  id="report-category"
                  value={category}
                  onChange={(e) => handleCategoryChange(e.target.value as GrievanceCategory)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:border-[#1D4ED8]"
                >
                  {(Object.keys(CATEGORY_CONFIG) as GrievanceCategory[]).map((key) => (
                    <option key={key} value={key}>
                      {CATEGORY_CONFIG[key].label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="report-priority" className="block text-sm font-medium text-slate-800 mb-1.5">
                  Urgency
                </label>
                <select
                  id="report-priority"
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as GrievancePriority)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:border-[#1D4ED8]"
                >
                  {(Object.keys(PRIORITY_CONFIG) as GrievancePriority[]).map((key) => (
                    <option key={key} value={key}>
                      {PRIORITY_CONFIG[key].label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="report-title" className="block text-sm font-medium text-slate-800 mb-1.5">
                Issue Title
              </label>
              <input
                id="report-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Large pothole outside City Hospital gate"
                maxLength={120}
                className={`w-full px-3 py-2 text-sm border rounded-lg text-slate-900 focus:outline-none focus:ring-2 ${
                  errors.title
                    ? 'border-red-500 focus:ring-red-100'
                    : 'border-slate-300 focus:border-[#1D4ED8] focus:ring-blue-100'
                }`}
              />
              {errors.title && <p className="text-xs text-red-700 mt-1">{errors.title}</p>}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="report-ward" className="block text-sm font-medium text-slate-800 mb-1.5">
                  Ward
                </label>
                <select
                  id="report-ward"
                  value={wardId}
                  onChange={(e) => setWardId(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:border-[#1D4ED8]"
                >
                  {WARD_DEFINITIONS.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name} ({w.zone})
                    </option>
                  ))}
                </select>
                {errors.wardId && <p className="text-xs text-red-700 mt-1">{errors.wardId}</p>}
              </div>

              <div>
                <label htmlFor="report-location" className="block text-sm font-medium text-slate-800 mb-1.5">
                  Street or Landmark
                </label>
                <input
                  id="report-location"
                  type="text"
                  value={locationLabel}
                  onChange={(e) => setLocationLabel(e.target.value)}
                  placeholder="e.g., 5th Cross, near bus shelter"
                  maxLength={140}
                  className={`w-full px-3 py-2 text-sm border rounded-lg text-slate-900 focus:outline-none focus:ring-2 ${
                    errors.locationLabel
                      ? 'border-red-500 focus:ring-red-100'
                      : 'border-slate-300 focus:border-[#1D4ED8] focus:ring-blue-100'
                  }`}
                />
                {errors.locationLabel && (
                  <p className="text-xs text-red-700 mt-1">{errors.locationLabel}</p>
                )}
              </div>
            </div>

            <div>
              <label htmlFor="report-description" className="block text-sm font-medium text-slate-800 mb-1.5">
                Description
              </label>
              <textarea
                id="report-description"
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe severity, safety risk, and how long this issue has existed."
                maxLength={1000}
                className={`w-full px-3 py-2 text-sm border rounded-lg text-slate-900 focus:outline-none focus:ring-2 ${
                  errors.description
                    ? 'border-red-500 focus:ring-red-100'
                    : 'border-slate-300 focus:border-[#1D4ED8] focus:ring-blue-100'
                }`}
              />
              <div className="flex items-center justify-between mt-1">
                {errors.description ? (
                  <p className="text-xs text-red-700">{errors.description}</p>
                ) : (
                  <span className="text-xs text-slate-500">
                    Assigned department: {CATEGORY_CONFIG[category].department}
                  </span>
                )}
                <span className="text-xs font-mono text-slate-400 tabular-nums">
                  {description.length}/1000
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="report-name" className="block text-sm font-medium text-slate-800 mb-1.5">
                  Reporter Name
                </label>
                <input
                  id="report-name"
                  type="text"
                  value={reporterName}
                  onChange={(e) => setReporterName(e.target.value)}
                  placeholder="Your full name"
                  maxLength={80}
                  className={`w-full px-3 py-2 text-sm border rounded-lg text-slate-900 focus:outline-none focus:ring-2 ${
                    errors.reporterName
                      ? 'border-red-500 focus:ring-red-100'
                      : 'border-slate-300 focus:border-[#1D4ED8] focus:ring-blue-100'
                  }`}
                />
                {errors.reporterName && (
                  <p className="text-xs text-red-700 mt-1">{errors.reporterName}</p>
                )}
              </div>

              <div>
                <label htmlFor="report-phone" className="block text-sm font-medium text-slate-800 mb-1.5">
                  Phone Number <span className="text-slate-400 font-normal">(optional, kept private)</span>
                </label>
                <input
                  id="report-phone"
                  type="tel"
                  value={reporterPhone}
                  onChange={(e) => setReporterPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                  maxLength={24}
                  className={`w-full px-3 py-2 text-sm border rounded-lg text-slate-900 focus:outline-none focus:ring-2 ${
                    errors.reporterPhone
                      ? 'border-red-500 focus:ring-red-100'
                      : 'border-slate-300 focus:border-[#1D4ED8] focus:ring-blue-100'
                  }`}
                />
                {errors.reporterPhone && (
                  <p className="text-xs text-red-700 mt-1">{errors.reporterPhone}</p>
                )}
              </div>
            </div>

            <div>
              <span className="block text-sm font-medium text-slate-800 mb-1.5">Reference Photo</span>
              <div className="flex flex-wrap gap-2">
                {(['pothole', 'streetlight', 'drainage', 'waste', 'none'] as PhotoKey[]).map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setPhotoKey(key)}
                    aria-pressed={photoKey === key}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                      photoKey === key
                        ? 'border-[#1D4ED8] bg-blue-50 text-[#1D4ED8]'
                        : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {key === 'none'
                      ? 'No photo'
                      : key === 'pothole'
                        ? 'Road damage photo'
                        : key === 'streetlight'
                          ? 'Streetlight photo'
                          : key === 'drainage'
                            ? 'Drainage photo'
                            : 'Waste dump photo'}
                  </button>
                ))}
              </div>
            </div>

            {submitError && (
              <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5">
                {submitError}
              </p>
            )}

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={handleClose}
                className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2 text-sm font-medium text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF] disabled:opacity-60 cursor-pointer"
              >
                {submitting ? 'Submitting...' : 'Submit Complaint'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
