import { motion, useReducedMotion } from 'framer-motion';

const EASE_OUT = [0.22, 1, 0.36, 1];

export function FadeIn({ children, delay = 0, y = 24, className = '' }) {
  const prefersReduced = useReducedMotion();

  return (
    <motion.div
      className={className}
      initial={prefersReduced ? { opacity: 1 } : { opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.65, delay, ease: EASE_OUT }}
    >
      {children}
    </motion.div>
  );
}

export function SplitHeadline({
  text,
  as = 'h2',
  className = '',
  delay = 0,
  highlightWords = [],
}) {
  const prefersReduced = useReducedMotion();
  const words = text.split(' ');
  const Tag = as === 'h1' ? motion.h1 : as === 'h3' ? motion.h3 : motion.h2;

  if (prefersReduced) {
    const PlainTag = as;
    return (
      <PlainTag className={className}>
        {words.map((word, index) => {
          const isHighlighted = highlightWords.includes(word);
          return (
            <span key={`${word}-${index}`}>
              {isHighlighted ? <span className="headline-accent">{word}</span> : word}
              {index < words.length - 1 ? ' ' : ''}
            </span>
          );
        })}
      </PlainTag>
    );
  }

  return (
    <Tag
      className={className}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: 0.3 }}
      variants={{
        hidden: {},
        visible: {
          transition: {
            staggerChildren: 0.055,
            delayChildren: delay,
          },
        },
      }}
    >
      {words.map((word, index) => {
        const isHighlighted = highlightWords.includes(word);
        return (
          <span
            key={`${word}-${index}`}
            style={{
              display: 'inline-block',
              overflow: 'hidden',
              verticalAlign: 'bottom',
              marginRight: index < words.length - 1 ? '0.26em' : 0,
              paddingBottom: '0.06em',
            }}
          >
            <motion.span
              style={{ display: 'inline-block' }}
              className={isHighlighted ? 'headline-accent' : undefined}
              variants={{
                hidden: { y: '105%', opacity: 0 },
                visible: {
                  y: '0%',
                  opacity: 1,
                  transition: { duration: 0.62, ease: EASE_OUT },
                },
              }}
            >
              {word}
            </motion.span>
          </span>
        );
      })}
    </Tag>
  );
}

export function ImageReveal({ children, delay = 0, className = '' }) {
  const prefersReduced = useReducedMotion();

  return (
    <motion.div
      className={className}
      initial={
        prefersReduced
          ? { opacity: 1 }
          : { opacity: 0, clipPath: 'inset(10% 0% 10% 0% round 24px)', scale: 1.05 }
      }
      whileInView={{ opacity: 1, clipPath: 'inset(0% 0% 0% 0% round 24px)', scale: 1 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.85, delay, ease: EASE_OUT }}
    >
      {children}
    </motion.div>
  );
}

export function StaggerContainer({ children, className = '', delay = 0 }) {
  return (
    <motion.div
      className={className}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: 0.15 }}
      variants={{
        hidden: {},
        visible: {
          transition: {
            staggerChildren: 0.1,
            delayChildren: delay,
          },
        },
      }}
    >
      {children}
    </motion.div>
  );
}

export function StaggerItem({ children, className = '' }) {
  const prefersReduced = useReducedMotion();

  return (
    <motion.div
      className={className}
      variants={{
        hidden: prefersReduced ? { opacity: 1 } : { opacity: 0, y: 22 },
        visible: {
          opacity: 1,
          y: 0,
          transition: { duration: 0.58, ease: EASE_OUT },
        },
      }}
    >
      {children}
    </motion.div>
  );
}
