import { useState, type FormEvent } from 'react';
import {
  ApiClientError,
  submitDrawAuthorizationRequestSchema,
  type DrawAuthorization,
  type DrawStatus,
} from '@clubedarifa/shared';
import { useApiResource } from '../hooks/useApiResource.ts';
import { useSession } from '../state/SessionProvider.tsx';
import { api } from '../api.ts';

/**
 * Autorizacao legal do sorteio. O organizador registra o documento; quem marca
 * como verificada e a plataforma. A API e quem bloqueia a venda.
 */
const SITUACAO: Record<DrawAuthorization['status'], string> = {
  PENDENTE: 'Enviada, aguardando a conferência da plataforma.',
  VERIFICADA: 'Verificada pela plataforma.',
  RECUSADA: 'Recusada. Corrija os dados e envie de novo.',
};

const CAMPOS = [
  { nome: 'holderName', rotulo: 'Entidade autorizada', tipo: 'text' },
  { nome: 'holderCnpj', rotulo: 'CNPJ da entidade', tipo: 'text' },
  { nome: 'authority', rotulo: 'Órgão que autorizou', tipo: 'text' },
  { nome: 'authorizationNumber', rotulo: 'Número da autorização', tipo: 'text' },
  { nome: 'validFrom', rotulo: 'Válida de', tipo: 'date' },
  { nome: 'validUntil', rotulo: 'Válida até', tipo: 'date' },
  { nome: 'documentUrl', rotulo: 'Link do documento (https)', tipo: 'url' },
] as const;

type Campos = Record<(typeof CAMPOS)[number]['nome'], string>;

const VAZIO: Campos = {
  holderName: '',
  holderCnpj: '',
  authority: '',
  authorizationNumber: '',
  validFrom: '',
  validUntil: '',
  documentUrl: '',
};

/** Data de hoje em Brasilia, no mesmo formato da validade (AAAA-MM-DD). */
function hojeBrasilia(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
}

const dataBr = (iso: string) => iso.split('-').reverse().join('/');

export function AuthorizationSection({ drawId, status }: { drawId: string; status: DrawStatus }) {
  const { can } = useSession();
  const recurso = useApiResource(
    (signal) => api.call('tenantDrawAuthorization', undefined, { params: { id: drawId }, signal }),
    [drawId, status],
  );
  const [campos, setCampos] = useState<Campos>(VAZIO);
  const [editando, setEditando] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  if (recurso.status === 'loading') return null;
  if (recurso.status === 'error') {
    return (
      <p className="alert alert--danger" role="alert">
        <span className="alert__body">Não foi possível carregar a autorização deste sorteio.</span>
      </p>
    );
  }

  const { required, authorization: atual } = recurso.data!;
  // Ambiente que nao exige e sorteio sem documento: nada a mostrar.
  if (!required && !atual) return null;

  const vencida = atual !== null && atual.validUntil < hojeBrasilia();
  const travada = atual?.status === 'VERIFICADA' && status !== 'RASCUNHO' && !vencida;
  const podeEnviar = can('draw:lifecycle:write') && !travada;
  const mostrarForm = podeEnviar && (atual === null || editando);

  async function enviar(evento: FormEvent) {
    evento.preventDefault();
    const conferido = submitDrawAuthorizationRequestSchema.safeParse(campos);
    if (!conferido.success) {
      setErro(conferido.error.issues[0]?.message ?? 'Confira os dados informados.');
      return;
    }
    setEnviando(true);
    setErro(null);
    try {
      await api.call('submitDrawAuthorization', campos, { params: { id: drawId } });
      setEditando(false);
      recurso.reload();
    } catch (falha) {
      setErro(falha instanceof ApiClientError ? falha.message : 'Não foi possível enviar a autorização.');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <section className="section" aria-labelledby="autorizacao">
      <div className="section__head">
        <h2 className="section__title" id="autorizacao">
          Autorização legal
        </h2>
        {required && <span className="section__hint">Sem ela verificada, o sorteio não vende</span>}
      </div>

      <div className="card">
        <div className="card__body stack stack--sm">
          {atual ? (
            <>
              <p role="status">
                <strong>{vencida ? 'Vencida. Envie a autorização renovada.' : SITUACAO[atual.status]}</strong>
              </p>
              <p className="muted">
                {atual.holderName} · {atual.authority} nº {atual.authorizationNumber} · de {dataBr(atual.validFrom)} a{' '}
                {dataBr(atual.validUntil)} ·{' '}
                <a href={atual.documentUrl} target="_blank" rel="noreferrer noopener">
                  ver documento
                </a>
              </p>
              {atual.decisionNote && <p>Observação da plataforma: {atual.decisionNote}</p>}
              {podeEnviar && !editando && (
                <button
                  type="button"
                  className="btn btn--ghost btn--sm"
                  onClick={() => {
                    setCampos(Object.fromEntries(CAMPOS.map((c) => [c.nome, atual[c.nome]])) as Campos);
                    setEditando(true);
                  }}
                >
                  Substituir autorização
                </button>
              )}
            </>
          ) : (
            <p>
              Sorteio com venda de números exige autorização prévia do órgão competente (Lei
              5.768/1971). Informe a autorização deste sorteio.
            </p>
          )}

          {mostrarForm && (
            <form className="form-grid" onSubmit={(e) => void enviar(e)}>
              {CAMPOS.map((campo) => (
                <div className="field" key={campo.nome}>
                  <label className="field__label" htmlFor={`aut-${campo.nome}`}>
                    {campo.rotulo}
                  </label>
                  <input
                    id={`aut-${campo.nome}`}
                    className="field__input"
                    type={campo.tipo}
                    required
                    value={campos[campo.nome]}
                    onChange={(e) => setCampos((antes) => ({ ...antes, [campo.nome]: e.target.value }))}
                  />
                </div>
              ))}
              {erro && (
                <p className="alert alert--danger" role="alert">
                  <span className="alert__body">{erro}</span>
                </p>
              )}
              <div className="form-actions">
                <button type="submit" className="btn btn--primary" disabled={enviando}>
                  {enviando ? 'Enviando…' : 'Enviar para conferência'}
                </button>
                {atual && (
                  <button type="button" className="btn btn--ghost" onClick={() => setEditando(false)}>
                    Cancelar
                  </button>
                )}
              </div>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}
