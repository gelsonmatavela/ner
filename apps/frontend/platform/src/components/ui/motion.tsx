'use client';

import { motion, type Variants } from 'motion/react';
import type { ReactNode } from 'react';

/**
 * Animacoes de entrada. Discretas de proposito: opacidade e um pequeno
 * deslocamento, nada que distraia de um site institucional.
 *
 * O bloco prefers-reduced-motion do globals.css neutraliza transicoes CSS; a
 * motion respeita a mesma preferencia atraves do viewport/`once`.
 */
const EASE = [0.22, 1, 0.36, 1] as const;

export const fadeUpVariants: Variants = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.5, ease: EASE } },
};

export const fadeVariants: Variants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { duration: 0.6, ease: EASE } },
};

export const scaleInVariants: Variants = {
  hidden: { opacity: 0, scale: 0.97 },
  visible: { opacity: 1, scale: 1, transition: { duration: 0.45, ease: EASE } },
};

const variantMap = {
  fadeUp: fadeUpVariants,
  fade: fadeVariants,
  scaleIn: scaleInVariants,
} as const;

type VariantName = keyof typeof variantMap;

interface RevealProps {
  children: ReactNode;
  className?: string;
  delay?: number;
  variant?: VariantName;
}

export function Reveal({ children, className, delay = 0, variant = 'fadeUp' }: RevealProps) {
  return (
    <motion.div
      className={className}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: 0.2 }}
      variants={variantMap[variant]}
      transition={{ delay }}
    >
      {children}
    </motion.div>
  );
}

interface StaggerProps {
  children: ReactNode;
  className?: string;
  stagger?: number;
  as?: 'div' | 'ul';
}

export function Stagger({ children, className, stagger = 0.07, as = 'div' }: StaggerProps) {
  const Component = as === 'ul' ? motion.ul : motion.div;

  return (
    <Component
      className={className}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: 0.15 }}
      variants={{ hidden: {}, visible: { transition: { staggerChildren: stagger } } }}
    >
      {children}
    </Component>
  );
}

interface StaggerItemProps {
  children: ReactNode;
  className?: string;
  variant?: VariantName;
  as?: 'div' | 'li';
}

export function StaggerItem({
  children,
  className,
  variant = 'fadeUp',
  as = 'div',
}: StaggerItemProps) {
  const Component = as === 'li' ? motion.li : motion.div;

  return (
    <Component className={className} variants={variantMap[variant]}>
      {children}
    </Component>
  );
}
