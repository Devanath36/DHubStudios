import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CheckSquare, Plus, Trash2 } from 'lucide-react';

interface ProjectTaskItem {
  id: string;
  title: string;
  completed: boolean;
  createdAt: number;
}

type TaskFilter = 'all' | 'active' | 'done';

interface ProjectTaskChecklistProps {
  projectId: string;
}

const STORAGE_PREFIX = 'dh_studio_project_tasks_v1_';

function loadTasks(projectId: string): ProjectTaskItem[] {
  try {
    const raw = window.localStorage.getItem(`${STORAGE_PREFIX}${projectId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is ProjectTaskItem =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof (item as ProjectTaskItem).id === 'string' &&
        typeof (item as ProjectTaskItem).title === 'string' &&
        typeof (item as ProjectTaskItem).completed === 'boolean' &&
        typeof (item as ProjectTaskItem).createdAt === 'number'
    );
  } catch {
    return [];
  }
}

function saveTasks(projectId: string, tasks: ProjectTaskItem[]): void {
  try {
    window.localStorage.setItem(`${STORAGE_PREFIX}${projectId}`, JSON.stringify(tasks));
  } catch {
    // Ignore storage quota errors
  }
}

export const AnimatedChecklistMark: React.FC<{ checked: boolean; size?: 'sm' | 'md' }> = ({
  checked,
  size = 'md',
}) => {
  const boxClass = size === 'sm' ? 'w-4 h-4 rounded-[5px]' : 'w-5 h-5 rounded-md';
  const iconClass = size === 'sm' ? 'w-3 h-3' : 'w-3.5 h-3.5';

  return (
    <span
      aria-hidden="true"
      className={`relative inline-flex items-center justify-center shrink-0 border transition-colors duration-200 ${boxClass} ${
        checked
          ? 'bg-[#009F70] dark:bg-[#00D995] border-[#009F70] dark:border-[#00D995] text-white dark:text-[#051510]'
          : 'bg-white dark:bg-[#141D19] border-[#B7C7BD] dark:border-white/20 text-transparent group-hover/check:border-[#009F70] dark:group-hover/check:border-[#00D995]'
      }`}
    >
      <AnimatePresence mode="wait" initial={false}>
        {checked && (
          <motion.svg
            key="check"
            viewBox="0 0 16 16"
            fill="none"
            className={iconClass}
            initial={{ scale: 0.45, opacity: 0, rotate: -14 }}
            animate={{ scale: 1, opacity: 1, rotate: 0 }}
            exit={{ scale: 0.45, opacity: 0, rotate: 12 }}
            transition={{ type: 'spring', stiffness: 520, damping: 24, mass: 0.7 }}
          >
            <motion.path
              d="M3.2 8.4L6.5 11.7L12.8 4.8"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              exit={{ pathLength: 0 }}
              transition={{ type: 'spring', stiffness: 460, damping: 30, mass: 0.65 }}
            />
          </motion.svg>
        )}
      </AnimatePresence>
    </span>
  );
};

export const ProjectTaskChecklist: React.FC<ProjectTaskChecklistProps> = ({
  projectId,
}) => {
  const [tasks, setTasks] = useState<ProjectTaskItem[]>(() => loadTasks(projectId));
  const [draft, setDraft] = useState('');
  const [filter, setFilter] = useState<TaskFilter>('all');

  useEffect(() => {
    setTasks(loadTasks(projectId));
    setDraft('');
    setFilter('all');
  }, [projectId]);

  useEffect(() => {
    saveTasks(projectId, tasks);
  }, [projectId, tasks]);

  const completedCount = useMemo(
    () => tasks.filter((t) => t.completed).length,
    [tasks]
  );

  const visibleTasks = useMemo(() => {
    if (filter === 'active') return tasks.filter((t) => !t.completed);
    if (filter === 'done') return tasks.filter((t) => t.completed);
    return tasks;
  }, [tasks, filter]);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed) return;
    const nextItem: ProjectTaskItem = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      title: trimmed.slice(0, 140),
      completed: false,
      createdAt: Date.now(),
    };
    setTasks((prev) => [nextItem, ...prev]);
    setDraft('');
  };

  const handleToggle = (id: string) => {
    setTasks((prev) =>
      prev.map((task) =>
        task.id === id ? { ...task, completed: !task.completed } : task
      )
    );
  };

  const handleDelete = (id: string) => {
    setTasks((prev) => prev.filter((task) => task.id !== id));
  };

  return (
    <section className="p-4 sm:p-5 rounded-2xl bg-[#F4F7F5] dark:bg-[#101613] border border-[#DCE5DF] dark:border-white/[0.07] space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-[#17231D] dark:text-[#F5F7F6] flex items-center gap-1.5">
            <CheckSquare className="w-4 h-4 text-[#009F70] dark:text-[#00D995] shrink-0" />
            Task Checklist
          </h2>
          <p className="text-xs text-[#526158] dark:text-[#A0ADA6] mt-0.5 tabular-nums">
            {tasks.length === 0
              ? 'Break milestones into trackable steps'
              : `${completedCount} of ${tasks.length} completed`}
          </p>
        </div>

        {tasks.length > 0 && (
          <div
            className="inline-flex items-center p-0.5 rounded-lg bg-[#E6EEE9] dark:bg-white/[0.06] border border-[#DCE5DF] dark:border-white/[0.06]"
            role="tablist"
            aria-label="Filter checklist tasks"
          >
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'active', label: 'Active' },
                { id: 'done', label: 'Done' },
              ] as { id: TaskFilter; label: string }[]
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                role="tab"
                aria-selected={filter === opt.id}
                onClick={() => setFilter(opt.id)}
                className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors cursor-pointer ${
                  filter === opt.id
                    ? 'bg-white dark:bg-[#141D19] text-[#009F70] dark:text-[#00D995] shadow-xs'
                    : 'text-[#526158] dark:text-[#A0ADA6] hover:text-[#17231D] dark:hover:text-[#F5F7F6]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Add Task Form */}
      <form onSubmit={handleAdd} className="flex items-center gap-2">
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Add a task or milestone step..."
          aria-label="New task title"
          maxLength={140}
          className="flex-1 min-h-[40px] px-3 py-2 text-sm bg-white dark:bg-[#141D19] border border-[#DCE5DF] dark:border-white/[0.1] rounded-xl text-[#17231D] dark:text-[#F5F7F6] placeholder:text-[#718078] dark:placeholder:text-[#84928B] focus:outline-none focus:ring-2 focus:ring-[#009F70]/25 dark:focus:ring-[#00D995]/30 focus:border-[#009F70] dark:focus:border-[#00D995]"
        />
        <button
          type="submit"
          disabled={!draft.trim()}
          className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 py-2 text-xs font-bold text-white dark:text-[#051510] bg-[#009F70] dark:bg-[#00D995] rounded-xl hover:bg-[#00855E] dark:hover:bg-[#1ceba8] transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed shrink-0"
        >
          <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
          Add
        </button>
      </form>

      {/* Task List with Spring Entrance / Exit */}
      {visibleTasks.length === 0 ? (
        <div className="py-5 px-4 text-center rounded-xl bg-white/70 dark:bg-[#141D19]/60 border border-dashed border-[#DCE5DF] dark:border-white/[0.08]">
          <p className="text-xs text-[#526158] dark:text-[#A0ADA6]">
            {tasks.length === 0
              ? 'No checklist tasks added for this project yet.'
              : filter === 'active'
                ? 'All tasks are completed.'
                : 'No completed tasks yet.'}
          </p>
        </div>
      ) : (
        <ul className="space-y-2">
          <AnimatePresence initial={false} mode="popLayout">
            {visibleTasks.map((task) => (
              <motion.li
                key={task.id}
                layout
                initial={{ opacity: 0, y: 10, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, x: -18, scale: 0.94 }}
                transition={{
                  type: 'spring',
                  stiffness: 420,
                  damping: 28,
                  mass: 0.8,
                }}
                className="group/check flex items-center gap-3 px-3.5 py-2.5 rounded-xl bg-white dark:bg-[#141D19] border border-[#DCE5DF] dark:border-white/[0.07] hover:border-[#009F70]/45 dark:hover:border-[#00D995]/30 transition-colors"
              >
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={task.completed}
                  onClick={() => handleToggle(task.id)}
                  className="flex-1 flex items-center gap-3 text-left min-w-0 cursor-pointer focus:outline-none"
                >
                  <AnimatedChecklistMark checked={task.completed} />
                  <motion.span
                    animate={{
                      opacity: task.completed ? 0.58 : 1,
                    }}
                    transition={{ type: 'spring', stiffness: 360, damping: 28 }}
                    className={`text-sm font-medium break-words transition-all duration-200 ${
                      task.completed
                        ? 'line-through text-[#718078] dark:text-[#84928B]'
                        : 'text-[#17231D] dark:text-[#F5F7F6]'
                    }`}
                  >
                    {task.title}
                  </motion.span>
                </button>

                <button
                  type="button"
                  onClick={() => handleDelete(task.id)}
                  aria-label={`Delete task ${task.title}`}
                  title="Remove task"
                  className="p-1.5 rounded-lg text-[#718078] dark:text-[#84928B] hover:text-red-600 dark:hover:text-red-400 hover:bg-red-500/10 transition-colors cursor-pointer shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      )}
    </section>
  );
};
