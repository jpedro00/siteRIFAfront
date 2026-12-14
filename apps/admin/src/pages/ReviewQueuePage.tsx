import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, ClipboardCheck, RefreshCw, Undo2 } from 'lucide-react';
import {
  ApiClientError,
  formatCents,
  formatDate,
  formatDateTime,
  type PlatformReviewDecision,
  type ReviewQueueItem,
  type ReviewQueueResponse,
} from '@clubedarifa/shared';
import { api } from '../api.ts';
import { useSession } from '../state/SessionProvider.tsx';
import { ErrorState } from '../components/States.tsx';

/**
 * Fila de revisão de compliance. DOC-01 seção 7 · RN02.
 *
 * Todo sorteio sai de RASCUNHO para REVISÃO COMPLIANCE, e é AQUI que alguém da
 * plataforma decide: aprovar para vender agora (ATIVA), aprovar para vender
 * depois (AGENDADA) ou devolver ao organizador (RASCUNHO) — e devolver exige
 * dizer o que corrigir.
 *
 * Os botões só aparecem para `platform:review:decide`; o backend recusa a rota
 * de qualquer forma. Esconder é conveniência, não controle de acesso.
 */
export function ReviewQueuePage() {
  const { can } = useSession();
  const [data, setData] = useState<ReviewQueueResponse | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(() => {
    setLoading(true);
    setError(null);
    setExtras([]);
    setCursor(undefined);
    api
      .call('platformReviewQueue')
      .then(setData)
      .catch(setError)
      .finally(() => setLoading(false));
  }, []);

  useEffect(load, [load]);

  const [extras, setExtras] = useState<NonNullable<typeof data>['draws']>([]);
  const [cursor, setCursor] = useState<string | null | undefined>(undefined);
  const draws = [...(data?.draws ?? []), ...extras];
  const proximo = cursor === undefined ? (data?.nextCursor ?? null) : cursor;
  const carregarMais = () => {
    if (!proximo) return;
    api
      .call('platformReviewQueue', undefined, { query: { cursor: proximo } })
      .then((r) => {
        setExtras((antes) => [...antes, ...r.draws]);
        setCursor(r.nextCursor);
      })
      .catch(setError);
  };
  const podeDecidir = can('platform:review:decide');

  return (
    <>
      <header className="page-header">
        <div className="page-header__text">
          <h1 className="page-header__title">Fila de revisão</h1>
          <p className="page-header__description">
            Sorteios enviados pelos organizadores e aguardando decisão da plataforma.
          </p>
        </div>
        <div className="page-header__actions">
          <button type="button" className="btn btn--secondary" onClick={load} disabled={loading}>
            <RefreshCw size={16} aria-hidden="true" />
            Atualizar
          </button>
        </div>
      </header>

      {loading && (
        <p className="state state--loading" role="status" aria-live="polite">
          <span className="spinner" aria-hidden="true" /> Carregando a fila…
        </p>
      )}

      {!loading && error != null && <ErrorState error={error} onRetry={load} />}

      {!loading && error == null && draws.length === 0 && (
        <div className="empty-state">
          <span className="empty-state__icon">
            <ClipboardCheck size={26} aria-hidden="true" />
          </span>
          <h2 className="empty-state__title">Nenhum sorteio aguardando revisão</h2>
          <p className="empty-state__text">
            Quando um organizador enviar um sorteio, ele aparece aqui.
          </p>
        </div>
      )}

      {!loading && error == null && draws.length > 0 && (
        <ul className="stack" aria-label="Sorteios aguardando revisão">
          {draws.map((draw) => (
            <ReviewCard
              key={draw.id}
              draw={draw}
              podeDecidir={podeDecidir}
              exigeAutorizacao={data?.authorizationRequired ?? false}
              onDecided={load}
            />
          ))}
        </ul>
      )}
      {proximo && (
        <button type="button" className="btn btn--secondary" onClick={carregarMais}>
          Carregar mais
        </button>
      )}
    </>
  );
}

function ReviewCard({
  draw,
  podeDecidir,
  exigeAutorizacao,
  onDecided,
}: {
  draw: ReviewQueueItem;
  podeDecidir: boolean;
  exigeAutorizacao: boolean;
  onDecided: () => void;
}) {
  const [reprovando, setReprovando] = useState(false);
  const [motivo, setMotivo] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const decidir = useCallback(
    async (to: PlatformReviewDecision, reason?: string) => {
      setEnviando(true);
      setErro(null);
      try {
        await api.call(
          'platformReviewDecide',
          reason === undefined ? { to } : { to, reason },
          { params: { id: draw.id } },
        );
        onDecided();
      } catch (falha) {
        setErro(
          falha instanceof ApiClientError
            ? falha.message
            : 'Não foi possível registrar a decisão.',
        );
        setEnviando(false);
      }
    },
    [draw.id, onDecided],
  );

  const motivoValido = motivo.trim().length >= 3;
  // A API recusa a aprovação de qualquer forma; aqui é só para não oferecer o que vai falhar.
  const [situacao, setSituacao] = useState(draw.authorization?.status ?? null);
  const bloqueado = exigeAutorizacao && situacao !== 'VERIFICADA';

  return (
    <li className="card stack stack--sm">
      <div className="row row--between">
        <div>
          <h2 className="card__title">{draw.title}</h2>
          <p className="muted">
            {draw.tenantName} · <code className="slug">{draw.tenantSlug}</code>
          </p>
        </div>
        <span className="badge badge--warning">
          <span className="badge__dot" aria-hidden="true" />
          Em revisão
        </span>
      </div>

      <p>
        <strong>Prêmio:</strong> {draw.prizeName}
      </p>
      <p className="muted">
        Grade de {draw.totalNumbers} números · {formatCents(draw.unitPriceCents)} por número ·
        sorteio em {formatDate(draw.drawDate) ?? 'data não definida'}
      </p>

      <details className="review-detail">
        <summary>Ver o sorteio completo antes de decidir</summary>
        <div className="stack stack--sm review-detail__body">
          {draw.subtitle && (
            <p>
              <strong>Subtítulo:</strong> {draw.subtitle}
            </p>
          )}
          {draw.category && (
            <p>
              <strong>Categoria:</strong> {draw.category}
            </p>
          )}
          {draw.description && (
            <div>
              <p>
                <strong>Descrição</strong>
              </p>
              <p className="review-detail__text">{draw.description}</p>
            </div>
          )}

          <div>
            <p>
              <strong>Prêmios</strong>
            </p>
            <ol className="review-detail__prizes">
              {draw.prizes.map((p) => (
                <li key={p.position}>
                  {p.name}
                  {p.estimatedValueCents ? <span className="muted"> · valor estimado {formatCents(p.estimatedValueCents)}</span> : null}
                  {p.description && <span className="review-detail__sub">{p.description}</span>}
                  {p.imageUrl ? (
                    <span className="review-detail__sub">
                      Foto: <code>{p.imageUrl}</code>
                    </span>
                  ) : (
                    <span className="review-detail__sub muted">Sem foto</span>
                  )}
                </li>
              ))}
            </ol>
          </div>

          <div>
            <p>
              <strong>Cronograma</strong>
            </p>
            <ul className="plain-list">
              <li>Início das vendas: {draw.salesStartAt ? formatDateTime(draw.salesStartAt) : 'ao aprovar'}</li>
              <li>
                Fechamento: {{ AO_ESGOTAR: 'ao esgotar os números', POR_DATA: 'em data fixa', O_QUE_VIER_PRIMEIRO: 'o que vier primeiro' }[draw.closeMode]}
                {draw.closeAt ? ` — ${formatDateTime(draw.closeAt)}` : ''}
              </li>
              <li>Sorteio: {draw.drawDate ? formatDateTime(draw.drawDate) : 'não definido'} (Loteria Federal)</li>
              <li>
                Número apurado não vendido:{' '}
                {draw.noWinnerPolicy === 'PROXIMO_VENDIDO_ACIMA' ? 'vale o próximo vendido acima' : 'sem contemplado'}
              </li>
              <li>Avisos de “faltam X”: {draw.thresholds.join(', ')}</li>
            </ul>
          </div>

          <div>
            <p>
              <strong>Regulamento</strong>
            </p>
            {draw.regulation ? (
              <p className="review-detail__text">{draw.regulation}</p>
            ) : (
              <p className="alert alert--warning">Este sorteio não tem regulamento próprio.</p>
            )}
          </div>

          <p className="muted">
            Barra de progresso: {{ FALTAM: 'faltam X', PERCENTUAL: '% vendido', OCULTAR: 'oculta' }[draw.customization.progressMode]}
            {draw.customization.headline ? ` · chamada: “${draw.customization.headline}”` : ''}
            {draw.customization.ctaLabel ? ` · botão: “${draw.customization.ctaLabel}”` : ''}
            {' · enviado em '}
            {formatDateTime(draw.submittedAt)}
          </p>
        </div>
      </details>

      <AutorizacaoLegal
        draw={draw}
        situacao={situacao}
        exigida={exigeAutorizacao}
        podeDecidir={podeDecidir}
        onDecidida={setSituacao}
      />

      {erro && (
        <p className="alert alert--danger" role="alert">
          {erro}
        </p>
      )}

      {podeDecidir && !reprovando && (
        <div className="row">
          <button
            type="button"
            className="btn btn--primary btn--sm"
            disabled={enviando || bloqueado}
            onClick={() => void decidir('ATIVA')}
          >
            <CheckCircle2 size={16} aria-hidden="true" />
            Aprovar e ativar
          </button>
          <button
            type="button"
            className="btn btn--secondary btn--sm"
            disabled={enviando || bloqueado}
            onClick={() => void decidir('AGENDADA')}
          >
            Aprovar e agendar
          </button>
          <button
            type="button"
            className="btn btn--danger-ghost btn--sm"
            disabled={enviando}
            onClick={() => setReprovando(true)}
          >
            <Undo2 size={16} aria-hidden="true" />
            Reprovar
          </button>
        </div>
      )}

      {podeDecidir && reprovando && (
        <form
          className="stack stack--sm"
          onSubmit={(evento) => {
            evento.preventDefault();
            if (motivoValido) void decidir('RASCUNHO', motivo.trim());
          }}
        >
          <label className="field">
            <span className="field__label">Motivo da reprovação (fica registrado na auditoria)</span>
            <textarea
              className="input"
              rows={3}
              maxLength={500}
              value={motivo}
              onChange={(evento) => setMotivo(evento.target.value)}
              required
            />
          </label>
          <div className="row">
            <button
              type="submit"
              className="btn btn--danger btn--sm"
              disabled={enviando || !motivoValido}
            >
              Devolver ao organizador
            </button>
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              disabled={enviando}
              onClick={() => {
                setReprovando(false);
                setMotivo('');
              }}
            >
              Cancelar
            </button>
          </div>
        </form>
      )}
    </li>
  );
}

const SITUACAO_AUTORIZACAO = {
  PENDENTE: 'aguardando conferência',
  VERIFICADA: 'verificada',
  RECUSADA: 'recusada',
} as const;

/** Conferência da autorização legal (Lei 5.768/1971). Quem marca como verificada é a plataforma. */
function AutorizacaoLegal({
  draw,
  situacao,
  exigida,
  podeDecidir,
  onDecidida,
}: {
  draw: ReviewQueueItem;
  situacao: keyof typeof SITUACAO_AUTORIZACAO | null;
  exigida: boolean;
  podeDecidir: boolean;
  onDecidida: (situacao: 'VERIFICADA' | 'RECUSADA') => void;
}) {
  const [nota, setNota] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const doc = draw.authorization;

  if (!doc) {
    return exigida ? (
      <p className="alert alert--warning">
        Sem autorização legal enviada: este sorteio não pode ser aprovado.
      </p>
    ) : null;
  }

  async function decidir(decision: 'VERIFICADA' | 'RECUSADA') {
    setEnviando(true);
    setErro(null);
    try {
      await api.call(
        'platformDrawAuthorizationDecide',
        nota.trim() ? { decision, note: nota.trim() } : { decision },
        { params: { id: draw.id } },
      );
      onDecidida(decision);
    } catch (falha) {
      setErro(falha instanceof ApiClientError ? falha.message : 'Não foi possível registrar a conferência.');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="stack stack--sm">
      <p>
        <strong>Autorização legal:</strong> {situacao ? SITUACAO_AUTORIZACAO[situacao] : 'não enviada'}
      </p>
      <p className="muted">
        {doc.holderName} · CNPJ {doc.holderCnpj} · {doc.authority} nº {doc.authorizationNumber} · de{' '}
        {doc.validFrom.split('-').reverse().join('/')} a {doc.validUntil.split('-').reverse().join('/')} ·{' '}
        <a href={doc.documentUrl} target="_blank" rel="noreferrer noopener">
          abrir documento
        </a>
      </p>
      {podeDecidir && (
        <div className="row">
          <label className="field">
            <span className="field__label">Observação (obrigatória para recusar)</span>
            <input className="input" maxLength={500} value={nota} onChange={(e) => setNota(e.target.value)} />
          </label>
          <button
            type="button"
            className="btn btn--secondary btn--sm"
            disabled={enviando || situacao === 'VERIFICADA'}
            onClick={() => void decidir('VERIFICADA')}
          >
            Marcar como verificada
          </button>
          <button
            type="button"
            className="btn btn--danger-ghost btn--sm"
            disabled={enviando || nota.trim().length < 3}
            onClick={() => void decidir('RECUSADA')}
          >
            Recusar autorização
          </button>
        </div>
      )}
      {erro && (
        <p className="alert alert--danger" role="alert">
          {erro}
        </p>
      )}
    </div>
  );
}
