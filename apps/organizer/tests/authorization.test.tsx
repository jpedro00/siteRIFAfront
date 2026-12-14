import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { DrawAuthorization } from '@clubedarifa/shared';

const h = vi.hoisted(() => ({ call: vi.fn() }));

vi.mock('../src/api.ts', () => ({ api: { call: h.call }, apiBaseUrl: 'https://api.test' }));
vi.mock('../src/state/SessionProvider.tsx', () => ({ useSession: () => ({ can: () => true }) }));

import { AuthorizationSection } from '../src/components/AuthorizationSection.tsx';

const doc: DrawAuthorization = {
  holderName: 'Associação Beneficente',
  holderCnpj: '11222333000181',
  authority: 'SPA/MF',
  authorizationNumber: 'AUT-1',
  validFrom: '2020-01-01',
  validUntil: '2999-01-01',
  documentUrl: 'https://example.org/a.pdf',
  status: 'VERIFICADA',
  decisionNote: null,
  decidedAt: null,
};

function responde(required: boolean, authorization: DrawAuthorization | null) {
  h.call.mockImplementation(async () => ({ required, authorization }));
}

beforeEach(() => h.call.mockReset());

describe('autorização legal no painel', () => {
  it('avisa o CNPJ errado sem chamar a API', async () => {
    responde(true, null);
    render(<AuthorizationSection drawId="d1" status="RASCUNHO" />);
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText('Entidade autorizada'), 'Associação');
    await user.type(screen.getByLabelText('CNPJ da entidade'), '11.222.333/0001-00');
    await user.type(screen.getByLabelText('Órgão que autorizou'), 'SPA/MF');
    await user.type(screen.getByLabelText('Número da autorização'), 'AUT-1');
    await user.type(screen.getByLabelText('Válida de'), '2030-01-01');
    await user.type(screen.getByLabelText('Válida até'), '2030-02-01');
    await user.type(screen.getByLabelText('Link do documento (https)'), 'https://example.org/a.pdf');
    await user.click(screen.getByRole('button', { name: 'Enviar para conferência' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('CNPJ inválido.');
    expect(h.call).toHaveBeenCalledTimes(1); // so a leitura
  });

  it('verificada e publicada não se troca; vencida pode ser renovada', async () => {
    responde(true, doc);
    const { unmount } = render(<AuthorizationSection drawId="d1" status="ATIVA" />);
    await screen.findByText('Verificada pela plataforma.');
    expect(screen.queryByRole('button', { name: 'Substituir autorização' })).toBeNull();
    unmount();

    responde(true, { ...doc, validUntil: '2020-02-01' });
    render(<AuthorizationSection drawId="d1" status="ATIVA" />);
    await screen.findByText('Vencida. Envie a autorização renovada.');
    expect(screen.getByRole('button', { name: 'Substituir autorização' })).toBeInTheDocument();
  });
});
