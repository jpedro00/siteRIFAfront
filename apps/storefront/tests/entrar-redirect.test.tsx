import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { RedirectKeepingSearch } from '../src/components/RedirectKeepingSearch.tsx';

function Destino() {
  const { pathname, search } = useLocation();
  return <p>{pathname}{search}</p>;
}

describe('/entrar', () => {
  it('leva para /conta sem perder o destino', () => {
    render(
      <MemoryRouter initialEntries={['/entrar?next=%2Fpedido%2F1']}>
        <Routes>
          <Route path="/entrar" element={<RedirectKeepingSearch to="/conta" />} />
          <Route path="/conta" element={<Destino />} />
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.getByText('/conta?next=%2Fpedido%2F1')).toBeInTheDocument();
  });
});
