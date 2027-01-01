import React, { useEffect, useState } from 'react';
import { Loader2, Paperclip, Trash2, X } from 'lucide-react';
import {
  Attachment,
  Idea,
  LIMITS,
  Project,
  ProjectFormInput,
  ProjectStatus,
  UploadProgressItem,
} from '../types';
import {
  PROJECT_STATUS_OPTIONS,
  STATUS_META,
  clampProgress,
  formatBytes,
  getTodayIsoDate,
  validateFileForUpload,
  validateProjectFormInput,
} from '../utils/validation';
import { StringListInput, StringListSuggestion } from './StringListInput';
import { RichNotesEditor } from './RichNotesEditor';
import { MediaUploadControls } from './MediaUploadControls';
import { UploadProgressList } from './UploadProgressList';

interface ProjectFormModalProps {
  open: boolean;
  mode: 'create' | 'edit' | 'convert';
  initialProject?: Project;
  sourceIdea?: Idea;
  defaultStatus?: ProjectStatus;
  carriedAttachments?: Attachment[];
  techSuggestions?: StringListSuggestion[];
  uploadProgress?: UploadProgressItem[];
  onPauseUpload?: (fileKey: string) => void;
  onResumeUpload?: (fileKey: string) => void;
  onCancelUpload?: (fileKey: string) => void;
  onRetryUpload?: (fileKey: string) => void;
  onDismissUpload?: (fileKey: string) => void;
  onClose: () => void;
  onSubmit: (
    input: ProjectFormInput,
    newFiles: File[],
    selectedCarriedAttachments: Attachment[]
  ) => Promise<void>;
}

export const ProjectFormModal: React.FC<ProjectFormModalProps> = ({
  open,
  mode,
  initialProject,
  sourceIdea,
  defaultStatus = 'in_progress',
  carriedAttachments = [],
  techSuggestions = [],
  uploadProgress = [],
  onPauseUpload,
  onResumeUpload,
  onCancelUpload,
  onRetryUpload,
  onDismissUpload,
  onClose,
  onSubmit,
}) => {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [problemStatement, setProblemStatement] = useState('');
  const [status, setStatus] = useState<ProjectStatus>(defaultStatus);
  const [progressPercentage, setProgressPercentage] = useState<number>(0);
  const [currentMilestone, setCurrentMilestone] = useState('');
  const [progressDescription, setProgressDescription] = useState('');
  const [githubUrl, setGithubUrl] = useState('');
  const [deploymentUrl, setDeploymentUrl] = useState('');
  const [driveUrl, setDriveUrl] = useState('');
  const [technologies, setTechnologies] = useState<string[]>([]);
  const [referenceUrls, setReferenceUrls] = useState<string[]>([]);
  const [workingFlow, setWorkingFlow] = useState('');
  const [implementationMethodology, setImplementationMethodology] =
    useState('');
  const [notes, setNotes] = useState('');
  const [startDate, setStartDate] = useState('');
  const [expectedCompletionDate, setExpectedCompletionDate] = useState('');
  const [actualCompletionDate, setActualCompletionDate] = useState('');
  const [newFiles, setNewFiles] = useState<File[]>([]);
  const [keptCarriedIds, setKeptCarriedIds] = useState<Set<string>>(new Set());
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;

    if (mode === 'edit' && initialProject) {
      setTitle(initialProject.title ?? '');
      setDescription(initialProject.description ?? '');
      setProblemStatement(initialProject.problemStatement ?? '');
      setStatus(initialProject.status ?? defaultStatus);
      setProgressPercentage(clampProgress(initialProject.progressPercentage));
      setCurrentMilestone(initialProject.currentMilestone ?? '');
      setProgressDescription(initialProject.progressDescription ?? '');
      setGithubUrl(initialProject.githubUrl ?? '');
      setDeploymentUrl(initialProject.deploymentUrl ?? '');
      setDriveUrl(initialProject.driveUrl ?? '');
      setTechnologies(
        Array.isArray(initialProject.technologies)
          ? initialProject.technologies
          : []
      );
      setReferenceUrls(
        Array.isArray(initialProject.referenceUrls)
          ? initialProject.referenceUrls
          : []
      );
      setWorkingFlow(initialProject.workingFlow ?? '');
      setImplementationMethodology(
        initialProject.implementationMethodology ?? ''
      );
      setNotes(initialProject.notes ?? '');
      setStartDate(initialProject.startDate ?? '');
      setExpectedCompletionDate(initialProject.expectedCompletionDate ?? '');
      setActualCompletionDate(initialProject.actualCompletionDate ?? '');
      setKeptCarriedIds(new Set());
    } else if (mode === 'convert' && sourceIdea) {
      setTitle(sourceIdea.title ?? '');
      setDescription(sourceIdea.description ?? '');
      setProblemStatement(sourceIdea.problemStatement ?? '');
      setStatus('upcoming');
      setProgressPercentage(0);
      setCurrentMilestone('');
      setProgressDescription('');
      setGithubUrl('');
      setDeploymentUrl('');
      setDriveUrl('');
      setTechnologies(
        Array.isArray(sourceIdea.technologiesRequired)
          ? sourceIdea.technologiesRequired
          : []
      );
      setReferenceUrls(
        Array.isArray(sourceIdea.referenceUrls) ? sourceIdea.referenceUrls : []
      );
      setWorkingFlow(sourceIdea.workingFlow ?? '');
      setImplementationMethodology(sourceIdea.implementationMethodology ?? '');
      setNotes(sourceIdea.notes ?? '');
      setStartDate('');
      setExpectedCompletionDate('');
      setActualCompletionDate('');
      setKeptCarriedIds(new Set(carriedAttachments.map((a) => a.id)));
    } else {
      setTitle('');
      setDescription('');
      setProblemStatement('');
      setStatus(defaultStatus);
      setProgressPercentage(defaultStatus === 'completed' ? 100 : 0);
      setCurrentMilestone('');
      setProgressDescription('');
      setGithubUrl('');
      setDeploymentUrl('');
      setDriveUrl('');
      setTechnologies([]);
      setReferenceUrls([]);
      setWorkingFlow('');
      setImplementationMethodology('');
      setNotes('');
      setStartDate('');
      setExpectedCompletionDate('');
      setActualCompletionDate('');
      setKeptCarriedIds(new Set());
    }
    setNewFiles([]);
    setErrors({});
  }, [open, mode, initialProject, sourceIdea, defaultStatus, carriedAttachments]);

  if (!open) return null;

  const handleFilesSelected = (picked: File[]) => {
    if (picked.length === 0) return;

    const validFiles: File[] = [];
    let fileErr: string | null = null;
    for (const f of picked) {
      const err = validateFileForUpload(f);
      if (err) {
        fileErr = err;
      } else {
        validFiles.push(f);
      }
    }
    if (fileErr) {
      setErrors((prev) => ({ ...prev, files: fileErr! }));
    } else {
      setErrors((prev) => {
        const next = { ...prev };
        delete next.files;
        return next;
      });
    }
    if (validFiles.length > 0) {
      setNewFiles((prev) => {
        const existingKeys = new Set(
          prev.map((f) => `${f.name}__${f.size}__${f.lastModified}`)
        );
        const deduped = validFiles.filter(
          (f) => !existingKeys.has(`${f.name}__${f.size}__${f.lastModified}`)
        );
        return [...prev, ...deduped];
      });
    }
  };

  const toggleCarried = (attId: string) => {
    setKeptCarriedIds((prev) => {
      const next = new Set(prev);
      if (next.has(attId)) next.delete(attId);
      else next.add(attId);
      return next;
    });
  };

  const validate = (): boolean => {
    const nextErrors = validateProjectFormInput({
      title,
      description,
      problemStatement,
      githubUrl,
      deploymentUrl,
      driveUrl,
      startDate,
      expectedCompletionDate,
      actualCompletionDate,
    });
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    setSubmitting(true);
    try {
      const selectedCarried = carriedAttachments.filter((a) =>
        keptCarriedIds.has(a.id)
      );
      await onSubmit(
        {
          title,
          description,
          problemStatement,
          status,
          progressPercentage: clampProgress(progressPercentage),
          currentMilestone,
          progressDescription,
          githubUrl,
          deploymentUrl,
          driveUrl,
          technologies,
          notes,
          workingFlow,
          implementationMethodology,
          referenceUrls,
          sourceIdeaId:
            mode === 'convert' && sourceIdea
              ? sourceIdea.id
              : initialProject?.sourceIdeaId ?? '',
          startDate,
          expectedCompletionDate,
          actualCompletionDate,
        },
        newFiles,
        selectedCarried
      );
    } catch (err) {
      setErrors((prev) => ({
        ...prev,
        form: err instanceof Error ? err.message : 'Failed to save project.',
      }));
    } finally {
      setSubmitting(false);
    }
  };

  const modalHeading =
    mode === 'edit'
      ? 'Edit Project'
      : mode === 'convert'
        ? 'Convert Idea into Project'
        : 'Add New Project';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-slate-900/45 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="project-form-title"
    >
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-t-2xl sm:rounded-xl shadow-xl w-full max-w-3xl max-h-[94dvh] sm:max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-4 sm:px-6 py-3.5 sm:py-4 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <div className="min-w-0 pr-2">
            <h2
              id="project-form-title"
              className="text-base sm:text-lg font-semibold text-slate-900 dark:text-slate-100 truncate"
            >
              {modalHeading}
            </h2>
            {mode === 'convert' && sourceIdea && (
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                Pre-filled from &ldquo;{sourceIdea.title}&rdquo;. Original idea stays in Ideas.
              </p>
            )}
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label="Close modal"
            className="p-2 text-slate-400 dark:text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-50 min-h-[44px] min-w-[44px] flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form
          noValidate
          onSubmit={handleSubmit}
          className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5"
        >
          {errors.form && (
            <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800/70 text-xs text-red-700 dark:text-red-300">
              {errors.form}
            </div>
          )}

          {/* Title & Status */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label
                htmlFor="proj-title"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Project Title <span className="text-red-600 dark:text-red-400">*</span>
              </label>
              <input
                id="proj-title"
                type="text"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  if (errors.title) setErrors((p) => ({ ...p, title: '' }));
                }}
                maxLength={LIMITS.TITLE_MAX}
                placeholder="e.g., Distributed Log Collector"
                className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-sm bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
              {errors.title && (
                <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.title}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="proj-status"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Status (Optional)
              </label>
              <select
                id="proj-status"
                value={status}
                onChange={(e) => {
                  const next = e.target.value as ProjectStatus;
                  setStatus(next);
                  if (next === 'completed' && !actualCompletionDate) {
                    setActualCompletionDate(getTodayIsoDate());
                  }
                }}
                className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-sm bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 cursor-pointer"
              >
                {PROJECT_STATUS_OPTIONS.map((st) => (
                  <option key={st} value={st}>
                    {STATUS_META[st].label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Progress Tracker (Optional, independent of status) */}
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="proj-progress-range"
                className="text-sm font-medium text-slate-800 dark:text-slate-200"
              >
                Progress Tracker (Optional)
              </label>
              <span className="text-xs font-mono font-semibold tabular-nums text-indigo-600 dark:text-indigo-400">
                {status === 'completed' ? 100 : clampProgress(progressPercentage)}%
              </span>
            </div>

            <div className="flex items-center gap-3">
              <input
                id="proj-progress-range"
                type="range"
                min={0}
                max={100}
                step={1}
                disabled={status === 'completed'}
                value={status === 'completed' ? 100 : clampProgress(progressPercentage)}
                onChange={(e) => setProgressPercentage(Number(e.target.value))}
                className="flex-1 accent-indigo-600 cursor-pointer disabled:opacity-50"
              />
              <input
                type="number"
                aria-label="Progress percentage"
                min={0}
                max={100}
                disabled={status === 'completed'}
                value={status === 'completed' ? 100 : clampProgress(progressPercentage)}
                onChange={(e) =>
                  setProgressPercentage(clampProgress(Number(e.target.value)))
                }
                className="w-20 min-h-[40px] px-2.5 py-1.5 text-sm font-mono tabular-nums text-center bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 disabled:bg-slate-100 dark:disabled:bg-slate-800"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="proj-milestone"
                  className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1"
                >
                  Current Milestone (Optional)
                </label>
                <input
                  id="proj-milestone"
                  type="text"
                  value={currentMilestone}
                  onChange={(e) => setCurrentMilestone(e.target.value)}
                  maxLength={LIMITS.MILESTONE_MAX}
                  placeholder="e.g., Auth & Firestore sync complete"
                  className="w-full min-h-[42px] sm:min-h-0 px-3 py-2 text-base sm:text-sm bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                />
              </div>
              <div>
                <label
                  htmlFor="proj-progress-desc"
                  className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1"
                >
                  Progress Update Notes (Optional)
                </label>
                <input
                  id="proj-progress-desc"
                  type="text"
                  value={progressDescription}
                  onChange={(e) => setProgressDescription(e.target.value)}
                  maxLength={LIMITS.PROGRESS_DESC_MAX}
                  placeholder="What was achieved or what's next..."
                  className="w-full min-h-[42px] sm:min-h-0 px-3 py-2 text-base sm:text-sm bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                />
              </div>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Setting 100% progress does not auto-complete the project; change Status explicitly when shipped.
            </p>
          </div>

          {/* Optional Project Schedule */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label
                htmlFor="proj-start-date"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Start Date (Optional)
              </label>
              <input
                id="proj-start-date"
                type="date"
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  if (errors.startDate)
                    setErrors((p) => ({ ...p, startDate: '' }));
                }}
                className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-sm bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
              {errors.startDate && (
                <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.startDate}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="proj-expected-date"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Expected Completion Date (Optional)
              </label>
              <input
                id="proj-expected-date"
                type="date"
                value={expectedCompletionDate}
                onChange={(e) => {
                  setExpectedCompletionDate(e.target.value);
                  if (errors.expectedCompletionDate)
                    setErrors((p) => ({ ...p, expectedCompletionDate: '' }));
                }}
                className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-sm bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
              {errors.expectedCompletionDate && (
                <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                  {errors.expectedCompletionDate}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="proj-actual-date"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Actual Completion Date (Optional)
              </label>
              <input
                id="proj-actual-date"
                type="date"
                value={actualCompletionDate}
                onChange={(e) => {
                  setActualCompletionDate(e.target.value);
                  if (errors.actualCompletionDate)
                    setErrors((p) => ({ ...p, actualCompletionDate: '' }));
                }}
                className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-sm bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
              {errors.actualCompletionDate && (
                <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                  {errors.actualCompletionDate}
                </p>
              )}
            </div>
          </div>

          {/* Mandatory Description */}
          <div>
            <label
              htmlFor="proj-desc"
              className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Project Description <span className="text-red-600 dark:text-red-400">*</span>
            </label>
            <textarea
              id="proj-desc"
              rows={3}
              value={description}
              onChange={(e) => {
                setDescription(e.target.value);
                if (errors.description)
                  setErrors((p) => ({ ...p, description: '' }));
              }}
              maxLength={LIMITS.DESCRIPTION_MAX}
              placeholder="Summarize what the software does, its core scope, and intended outcome..."
              className="w-full px-3 py-2 text-base sm:text-sm bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
            />
            {errors.description && (
              <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.description}</p>
            )}
          </div>

          {/* Mandatory Problem Statement */}
          <div>
            <label
              htmlFor="proj-problem"
              className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Problem Statement <span className="text-red-600 dark:text-red-400">*</span>
            </label>
            <textarea
              id="proj-problem"
              rows={3}
              value={problemStatement}
              onChange={(e) => {
                setProblemStatement(e.target.value);
                if (errors.problemStatement)
                  setErrors((p) => ({ ...p, problemStatement: '' }));
              }}
              maxLength={LIMITS.PROBLEM_MAX}
              placeholder="Describe the concrete problem or bottleneck this project addresses..."
              className="w-full px-3 py-2 text-base sm:text-sm bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
            />
            {errors.problemStatement && (
              <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                {errors.problemStatement}
              </p>
            )}
          </div>

          {/* Optional Links */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label
                htmlFor="proj-github"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                GitHub Repository URL (Optional)
              </label>
              <input
                id="proj-github"
                type="text"
                value={githubUrl}
                onChange={(e) => {
                  setGithubUrl(e.target.value);
                  if (errors.githubUrl)
                    setErrors((p) => ({ ...p, githubUrl: '' }));
                }}
                maxLength={LIMITS.URL_MAX}
                placeholder="https://github.com/user/repo"
                className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-sm bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
              {errors.githubUrl && (
                <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.githubUrl}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="proj-deploy"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Deployment / Live Demo URL (Optional)
              </label>
              <input
                id="proj-deploy"
                type="text"
                value={deploymentUrl}
                onChange={(e) => {
                  setDeploymentUrl(e.target.value);
                  if (errors.deploymentUrl)
                    setErrors((p) => ({ ...p, deploymentUrl: '' }));
                }}
                maxLength={LIMITS.URL_MAX}
                placeholder="https://myapp.example.com"
                className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-sm bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
              {errors.deploymentUrl && (
                <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                  {errors.deploymentUrl}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="proj-drive"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Google Drive URL (Optional)
              </label>
              <input
                id="proj-drive"
                type="text"
                value={driveUrl}
                onChange={(e) => {
                  setDriveUrl(e.target.value);
                  if (errors.driveUrl)
                    setErrors((p) => ({ ...p, driveUrl: '' }));
                }}
                maxLength={LIMITS.URL_MAX}
                placeholder="https://drive.google.com/..."
                className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-sm bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
              {errors.driveUrl && (
                <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.driveUrl}</p>
              )}
            </div>
          </div>

          {/* Technologies */}
          <StringListInput
            label="Technologies Used (Optional)"
            items={technologies}
            onChange={setTechnologies}
            placeholder="Enter technology name"
            maxItems={LIMITS.TECH_MAX_ITEMS}
            maxItemLen={LIMITS.TECH_ITEM_MAX}
            suggestions={techSuggestions}
          />

          {/* Working Flow & Methodology */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="proj-flow"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Working Flow (Optional)
              </label>
              <textarea
                id="proj-flow"
                rows={3}
                value={workingFlow}
                onChange={(e) => setWorkingFlow(e.target.value)}
                maxLength={LIMITS.FLOW_MAX}
                placeholder="End-to-end user or system flow..."
                className="w-full px-3 py-2 text-base sm:text-sm bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
            </div>
            <div>
              <label
                htmlFor="proj-method"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Implementation Methodology (Optional)
              </label>
              <textarea
                id="proj-method"
                rows={3}
                value={implementationMethodology}
                onChange={(e) => setImplementationMethodology(e.target.value)}
                maxLength={LIMITS.METHODOLOGY_MAX}
                placeholder="Architecture, milestones, or engineering approach..."
                className="w-full px-3 py-2 text-base sm:text-sm bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
            </div>
          </div>

          {/* Reference Links */}
          <StringListInput
            label="Reference Links (Optional)"
            items={referenceUrls}
            onChange={setReferenceUrls}
            placeholder="https://docs.example.com/spec"
            maxItems={LIMITS.REF_URL_MAX_ITEMS}
            maxItemLen={LIMITS.URL_MAX}
            isUrl
          />

          {/* Carried-over attachments during Idea -> Project conversion */}
          {mode === 'convert' && carriedAttachments.length > 0 && (
            <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200">
                <Paperclip className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                Carried-Over Attachments from Idea ({keptCarriedIds.size} selected)
              </div>
              <ul className="space-y-1.5">
                {carriedAttachments.map((att) => (
                  <li key={att.id} className="flex items-center gap-2.5">
                    <input
                      id={`carry-${att.id}`}
                      type="checkbox"
                      checked={keptCarriedIds.has(att.id)}
                      onChange={() => toggleCarried(att.id)}
                      className="rounded border-slate-300 dark:border-slate-700 accent-indigo-600 cursor-pointer"
                    />
                    <label
                      htmlFor={`carry-${att.id}`}
                      className="text-xs text-slate-700 dark:text-slate-300 cursor-pointer flex-1 truncate"
                    >
                      {att.fileName}{' '}
                      <span className="text-slate-400 dark:text-slate-500 tabular-nums">
                        ({formatBytes(att.fileSize)})
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* New Attachment Uploads */}
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                Upload Attachment Documents &amp; Photos (Optional)
              </label>
              <MediaUploadControls
                disabled={submitting}
                onFilesSelected={handleFilesSelected}
              />
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-2">
              Supports ZIP archives, source code, PDF, Office docs, images, videos, JSON, CSV, and Markdown. Active limit: 20 MB per file (up to 100 GB once Firebase Cloud Storage is enabled).
            </p>
            {errors.files && (
              <p className="mb-2 text-xs text-red-600 dark:text-red-400">{errors.files}</p>
            )}
            {newFiles.length > 0 && (
              <ul className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg">
                {newFiles.map((file, idx) => (
                  <li
                    key={`${file.name}-${idx}`}
                    className="flex items-center justify-between px-3 py-2 text-xs"
                  >
                    <span className="text-slate-800 dark:text-slate-200 truncate">
                      {file.name}{' '}
                      <span className="text-slate-400 dark:text-slate-500 tabular-nums">
                        ({formatBytes(file.size)})
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setNewFiles((prev) => prev.filter((_, i) => i !== idx))
                      }
                      aria-label={`Remove ${file.name}`}
                      className="text-slate-400 dark:text-slate-500 hover:text-red-600 dark:hover:text-red-400 cursor-pointer p-1.5"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <UploadProgressList
              items={uploadProgress}
              onPause={onPauseUpload}
              onResume={onResumeUpload}
              onCancel={onCancelUpload}
              onRetry={onRetryUpload}
              onDismiss={onDismissUpload}
              className="mt-3"
            />
          </div>

          {/* Additional Notes */}
          <RichNotesEditor
            id="proj-notes"
            label="Additional Notes (Optional)"
            value={notes}
            onChange={setNotes}
            maxLength={LIMITS.NOTES_MAX}
            placeholder="Deployment caveats, checklists, technical notes, or links..."
          />

          {/* Footer Buttons */}
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5 sm:gap-3">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="w-full sm:w-auto min-h-[44px] sm:min-h-0 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/80 transition-colors cursor-pointer disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="w-full sm:w-auto min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 transition-colors cursor-pointer disabled:opacity-60"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              {mode === 'edit'
                ? 'Save Changes'
                : mode === 'convert'
                  ? 'Save Converted Project'
                  : 'Create Project'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
