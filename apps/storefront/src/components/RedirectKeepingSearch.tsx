import { Navigate, useLocation } from 'react-router-dom';

/** Redireciona mantendo `?next=` e o resto da consulta: um atalho nao pode perder o destino. */
export function RedirectKeepingSearch({ to }: { to: string }) {
  const { search } = useLocation();
  return <Navigate to={`${to}${search}`} replace />;
}
