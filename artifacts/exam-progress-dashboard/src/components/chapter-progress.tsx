import { BookOpen, Check, CircleCheck, RefreshCw } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';

type Stage = 'not-started' | 'learning' | 'practicing' | 'strong';

const stages = [
  { status: 'learning', label: 'Learning', icon: BookOpen, confidence: 33 },
  { status: 'practicing', label: 'Practicing', icon: RefreshCw, confidence: 67 },
  { status: 'strong', label: 'Mastered', icon: CircleCheck, confidence: 100 },
] as const;

export function ChapterProgress({ status, name, onChange }: {
  status: Stage;
  name: string;
  onChange: (status: Stage, confidence: number) => void;
}) {
  const current = stages.findIndex((stage) => stage.status === status);
  return (
    <motion.div className="chapter-progress" layout
      transition={{ layout: { type: 'spring', stiffness: 360, damping: 32 } }}>
      <AnimatePresence mode="wait" initial={false}>
        {current < 0 ? (
          <motion.button key="start" type="button" className="chapter-start focus-ring"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            aria-label={`Start learning ${name}`}
            onClick={() => onChange('learning', 33)}>
            <BookOpen size={17} />
            <span>Start learning</span>
          </motion.button>
        ) : (
          <motion.div key="stages" className="chapter-stages" role="group" aria-label={`Progress for ${name}`}
            initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -8 }}
            transition={{ duration: 0.18 }}>
            <motion.span aria-hidden="true" className="chapter-track-fill"
              initial={{ width: 0 }} animate={{ width: `${Math.max(0, current) * 33}%` }}
              transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }} />
            {stages.map(({ status: next, label, icon: Icon, confidence }, index) => (
              <button key={next} type="button" className="chapter-stage focus-ring"
                data-reached={index <= current} aria-pressed={index === current}
                disabled={index > current + 1}
                title={index === current ? 'Move back one stage' : `Mark ${label}`}
                onClick={() => {
                  if (index === current) {
                    const previous = stages[index - 1];
                    onChange(previous?.status ?? 'not-started', previous?.confidence ?? 0);
                  } else if (index <= current + 1) onChange(next, confidence);
                }}>
                <motion.span className="chapter-node" animate={{ scale: index === current ? 1.06 : 1 }}
                  transition={{ type: 'spring', stiffness: 400, damping: 26 }}>
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.span key={index < current ? 'check' : 'icon'}
                      initial={{ opacity: 0, scale: 0.65 }} animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.65 }} transition={{ duration: 0.12 }}>
                      {index < current ? <Check size={14} /> : <Icon size={14} />}
                    </motion.span>
                  </AnimatePresence>
                </motion.span>
                <span>{label}</span>
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
