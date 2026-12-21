import { lazy, type ComponentType, type LazyExoticComponent } from 'react';

/** `React.lazy` para modulos com export nomeado: `lazyNamed(() => import('./X.tsx'), 'X')`. */
export function lazyNamed<K extends string>(
  loader: () => Promise<Record<K, ComponentType>>,
  name: K,
): LazyExoticComponent<ComponentType> {
  return lazy(() => loader().then((m) => ({ default: m[name] })));
}
