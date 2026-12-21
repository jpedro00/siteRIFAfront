import type { CSSProperties, ElementType, ReactNode } from 'react';
import { useInView } from '../hooks/useInView.ts';

/**
 * Revela o conteudo ao entrar na tela (opacidade + leve subida).
 *
 * So anima `opacity` e `transform`, entao nao causa salto de layout: o espaco
 * ja esta reservado. Com `prefers-reduced-motion` o CSS mostra tudo parado.
 */
export function Reveal({
  as,
  className = '',
  delayMs = 0,
  children,
}: {
  as?: ElementType;
  className?: string;
  delayMs?: number;
  children: ReactNode;
}) {
  const Tag = as ?? 'div';
  const [ref, visto] = useInView<HTMLElement>();
  const style = delayMs > 0 ? ({ '--reveal-delay': `${delayMs}ms` } as CSSProperties) : undefined;
  return (
    <Tag ref={ref} className={`reveal${visto ? ' is-visible' : ''} ${className}`.trim()} style={style}>
      {children}
    </Tag>
  );
}
