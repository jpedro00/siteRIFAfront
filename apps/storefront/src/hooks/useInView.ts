import { useEffect, useRef, useState } from 'react';

/**
 * Diz quando o elemento entrou na tela pela primeira vez (uma vez so).
 *
 * Sem `IntersectionObserver` (testes em jsdom, navegador muito antigo) devolve
 * `true` na hora: conteudo nunca fica escondido por falta de suporte.
 */
export function useInView<T extends Element>(rootMargin = '0px 0px -8% 0px') {
  const ref = useRef<T | null>(null);
  const [visto, setVisto] = useState(() => typeof IntersectionObserver === 'undefined');

  useEffect(() => {
    if (visto) return;
    const el = ref.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      (entradas) => {
        if (entradas.some((e) => e.isIntersecting)) {
          setVisto(true);
          obs.disconnect();
        }
      },
      { rootMargin, threshold: 0.05 },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [visto, rootMargin]);

  return [ref, visto] as const;
}
