import { useCallback, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  BadgeDollarSign,
  Copy,
  Pencil,
  CalendarDays,
  ExternalLink,
  Hash,
  Pause,
  Play,
  Send,
  Square,
  Ticket,
  Timer,
} from 'lucide-react';
import {
  formatCents,
  formatCentsCompact,
  formatDateTime,
  formatInteger,
  formatNumberLabel,
  labelDigitsForGridSize,
  ORGANIZER_DRAW_TRANSITIONS,
  percentOf,
  storefrontDrawUrl,
  type DrawStatus,
  type OrganizerDraw,
} from '@clubedarifa/shared';
import { AuthorizationSection } from '../components/AuthorizationSection.tsx';
import { BuyersSection } from '../components/BuyersSection.tsx';
import { EntitlementNotice } from '../components/BillingUi.tsx';
import { EntitlementSummary } from '../components/EntitlementSummary.tsx';
import { describeEntitlementError } from '../lib/billingCopy.ts';
import { ResultSection } from '../components/ResultSection.tsx';
import { ErrorPanel, MetricCard, MetricsSkeleton, PageHeader, StatusBadge } from '../components/Ui.tsx';
import { useApiResource } from '../hooks/useApiResource.ts';
import { useSession } from '../state/SessionProvider.tsx';
import { api } from '../api.ts';

/**
 * Detalhe do sorteio: `/sorteios/:id`.
 *
 * TRANSICOES
 * ----------
 * Os botoes espelham `ORGANIZER_DRAW_TRANSITIONS`, do pacote compartilhado — a
 * MESMA tabela que a API aplica. RASCUNHO nao "abre vendas": ele vai para
 * revisao, e quem aprova e a plataforma (RN02). ATIVA pausa ou encerra; PAUSADA
 * retoma ou encerra. A lista aqui evita oferecer um caminho que a API vai
 * recusar, mas quem decide continua sendo o backend: esconder botao nao e regra
 * de negocio.
 *
 * Encerrar vendas e IRREVERSIVEL, entao pede confirmacao. A confirmacao e um
 * painel na propria tela, nao `window.confirm` — o dialogo nativo nao recebe
 * estilo, nao explica a consequencia e trava a aba.
 */
type StatusOrganizador = keyof typeof ORGANIZER_DRAW_TRANSITIONS;

const ROTULOS_ACAO: Partial<
  Record<DrawStatus, { rotulo: string; icone: typeof Play; variante: string }>
> = {
  'REVISÃO COMPLIANCE': { rotulo: 'Enviar para revisão', icone: Send, variante: 'btn--primary' },
  ATIVA: { rotulo: 'Retomar vendas', icone: Play, variante: 'btn--primary' },
  PAUSADA: { rotulo: 'Pausar vendas', icone: Pause, variante: 'btn--secondary' },
  'VENDAS ENCERRADAS': { rotulo: 'Encerrar vendas', icone: Square, variante: 'btn--danger-ghost' },
};

/** Estados em que o sorteio ainda nao esta publicado na vitrine. */
const SEM_VITRINE: readonly DrawStatus[] = ['RASCUNHO', 'REVISÃO COMPLIANCE', 'AGENDADA'];

function acoesPara(de: DrawStatus) {
  const destinos = ORGANIZER_DRAW_TRANSITIONS[de as StatusOrganizador] ?? [];
  return destinos.flatMap((status) => {
    const info = ROTULOS_ACAO[status];
    if (!info) return [];
    // ATIVA a partir de PAUSADA e "retomar"; nunca aparece a partir de RASCUNHO,
    // porque a tabela compartilhada nao a oferece ali.
    return [{ status, ...info }];
  });
}

export function DrawDetailPage() {
  const { id = '' } = useParams<{ id: string }>();
  const { can } = useSession();

  const [alterando, setAlterando] = useState(false);
  const [erroAcao, setErroAcao] = useState<string | null>(null);
  // Limite do plano ou assinatura: a API recusou; a tela explica e oferece "Minha assinatura".
  const [erroOfereceAssinatura, setErroOfereceAssinatura] = useState(false);
  const [confirmando, setConfirmando] = useState(false);

  const sorteio = useApiResource<OrganizerDraw>(
    (signal) => api.call('organizerDraw', undefined, { params: { id }, signal }),
    [id],
  );

  const numeros = useApiResource(
    (signal) =>
      // Antes de publicar nao ha grade na rota publica (ela responde 404).
      sorteio.data && !SEM_VITRINE.includes(sorteio.data.status)
        ? api.call('publicDrawNumbers', undefined, { params: { id }, signal })
        : Promise.resolve(null),
    [id, sorteio.data?.id],
  );

  const mudarStatus = useCallback(
    async (status: DrawStatus) => {
      setAlterando(true);
      setErroAcao(null);
      setErroOfereceAssinatura(false);
      try {
        await api.call('updateDrawStatus', { status }, { params: { id } });
        setConfirmando(false);
        sorteio.reload();
        numeros.reload();
      } catch (falha) {
        const descricao = describeEntitlementError(falha, 'Não foi possível alterar a situação do sorteio.');
        setErroAcao(descricao.message);
        setErroOfereceAssinatura(descricao.offerSubscription);
      } finally {
        setAlterando(false);
      }
    },
    [id, numeros, sorteio],
  );

  if (sorteio.status === 'loading') {
    return (
      <>
        <PageHeader title="Carregando…" />
        <MetricsSkeleton />
      </>
    );
  }

  if (sorteio.status === 'error') {
    return <ErrorPanel error={sorteio.error} onRetry={sorteio.reload} />;
  }

  const draw = sorteio.data!;
  const percentual = percentOf(draw.paidCount, draw.totalNumbers);
  const disponiveis = Math.max(0, draw.totalNumbers - draw.takenCount);
  const dataSorteio = formatDateTime(draw.drawDate);
  const acoes = can('draw:lifecycle:write') ? acoesPara(draw.status) : [];

  // A base da vitrine e CONFIGURACAO, nao codigo: cada instalacao tem o
  // proprio dominio. A montagem e validacao moram em `@clubedarifa/shared` e
  // tem teste proprio.
  const urlVitrine = storefrontDrawUrl(
    import.meta.env['VITE_STOREFRONT_BASE_URL'] as string | undefined,
    draw.slug,
  );

  return (
    <>
      <Link className="back-link" to="/sorteios">
        <ArrowLeft size={16} aria-hidden="true" />
        Sorteios
      </Link>

      <PageHeader
        title={draw.title}
        description={draw.prizeName}
        badge={<StatusBadge status={draw.status} />}
        actions={
          <>
            {draw.status === 'RASCUNHO' && can('draw:write') && (
              <Link className="btn btn--secondary" to={`/sorteios/${draw.id}/editar`}>
                <Pencil size={16} aria-hidden="true" />
                Editar rascunho
              </Link>
            )}
            {can('draw:write') && (
              <Link className="btn btn--ghost" to={`/sorteios/novo?duplicar=${draw.id}`}>
                <Copy size={16} aria-hidden="true" />
                Duplicar
              </Link>
            )}
            {acoes.map((acao) => {
              const Icone = acao.icone;
              const encerrar = acao.status === 'VENDAS ENCERRADAS';
              return (
                <button
                  key={acao.status}
                  type="button"
                  className={`btn ${acao.variante}`}
                  disabled={alterando}
                  onClick={() => {
                    if (encerrar) {
                      setConfirmando(true);
                      return;
                    }
                    void mudarStatus(acao.status);
                  }}
                >
                  <Icone size={16} aria-hidden="true" />
                  {acao.rotulo}
                </button>
              );
            })}
            {/*
              O link so existe quando ha para onde apontar.

              `urlVitrine` e `null` quando VITE_STOREFRONT_BASE_URL nao esta
              configurada — e ai o botao SOME, em vez de virar um endereco
              quebrado. Nao ha queda para `localhost`: isso funcionaria na
              maquina de quem desenvolve e morreria no cliente, que e o pior
              jeito de falhar, porque passa pelo teste manual.

              Rascunho, revisao e agendada tambem nao mostram: nao estao publicados.
            */}
            {!SEM_VITRINE.includes(draw.status) && urlVitrine !== null && (
              <a
                className="btn btn--ghost"
                href={urlVitrine}
                // Outro dominio: abre em aba nova e sem passar o referenciador
                // nem a referencia `window.opener`.
                target="_blank"
                rel="noreferrer noopener"
              >
                <ExternalLink size={16} aria-hidden="true" />
                Ver na vitrine
              </a>
            )}
          </>
        }
      />

      {confirmando && (
        <div className="alert alert--warning" role="alertdialog" aria-labelledby="confirmar-titulo">
          <div className="alert__body stack stack--sm">
            <p className="alert__title" id="confirmar-titulo">
              Encerrar as vendas deste sorteio?
            </p>
            <p>
              Nenhum número poderá ser vendido depois disso, e esta ação não pode ser desfeita.
              Os números já pagos continuam válidos.
            </p>
            <div className="row">
              <button
                type="button"
                className="btn btn--danger btn--sm"
                disabled={alterando}
                onClick={() => void mudarStatus('VENDAS ENCERRADAS')}
              >
                {alterando ? <span className="btn__spinner" aria-hidden="true" /> : null}
                Encerrar vendas
              </button>
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                onClick={() => setConfirmando(false)}
              >
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}

      {draw.status === 'REVISÃO COMPLIANCE' && (
        <div className="alert alert--warning" role="status">
          <div className="alert__body stack stack--sm">
            <p className="alert__title">Aguardando revisão da plataforma</p>
            <p>
              O sorteio foi enviado e não pode ser alterado até a decisão. Se for reprovado, ele
              volta a rascunho para você corrigir e enviar de novo.
            </p>
          </div>
        </div>
      )}

      {draw.status === 'RASCUNHO' && <EntitlementSummary kind="draws" />}

      {erroAcao && erroOfereceAssinatura && (
        <EntitlementNotice message={erroAcao} offerSubscription canOpenSubscription={can('billing:read')} />
      )}
      {erroAcao && !erroOfereceAssinatura && (
        <div className="alert alert--danger" role="alert">
          <div className="alert__body">{erroAcao}</div>
        </div>
      )}

      <AuthorizationSection drawId={id} status={draw.status} />

      <div className="metrics">
        <MetricCard
          label="Números pagos"
          value={`${formatInteger(draw.paidCount)} / ${formatInteger(draw.totalNumbers)}`}
          hint={`${percentual}% da grade vendida`}
          icon={<Ticket size={17} aria-hidden="true" />}
          tone="success"
        />
        <MetricCard
          label="Reservados"
          value={formatInteger(draw.reservedCount)}
          hint="Reservas dentro do prazo de 30 minutos"
          icon={<Timer size={17} aria-hidden="true" />}
          tone="warning"
        />
        <MetricCard
          label="Aguardando pagamento"
          value={formatInteger(draw.pendingCount)}
          hint="Pedidos feitos, pagamento não confirmado"
          icon={<Hash size={17} aria-hidden="true" />}
          tone="neutral"
        />
        <MetricCard
          label="Arrecadação"
          value={formatCentsCompact(draw.revenueCents)}
          hint="Somente pedidos pagos"
          icon={<BadgeDollarSign size={17} aria-hidden="true" />}
          tone="success"
        />
      </div>

      <section className="section">
        <div className="section__head">
          <h2 className="section__title">Andamento das vendas</h2>
          <span className="section__hint">
            {formatInteger(disponiveis)} números ainda disponíveis
          </span>
        </div>

        <div className="card">
          <div className="card__body stack">
            <div className="progress progress--lg">
              <div
                className="progress__track"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={draw.totalNumbers}
                aria-valuenow={draw.paidCount}
                aria-valuetext={`${formatInteger(draw.paidCount)} de ${formatInteger(draw.totalNumbers)} vendidos`}
              >
                <div
                  className={`progress__fill${percentual >= 100 ? ' progress__fill--success' : ''}`}
                  style={{ width: `${percentual}%` }}
                />
              </div>
              <div className="progress__meta">
                <span>
                  <span className="progress__value">{percentual}%</span> vendido
                </span>
                <span>
                  <span className="progress__value">{formatInteger(disponiveis)}</span> disponíveis
                </span>
              </div>
            </div>

            <dl className="detail-list">
              <div className="detail-list__row">
                <dt>Valor por número</dt>
                <dd>{formatCents(draw.unitPriceCents)}</dd>
              </div>
              <div className="detail-list__row">
                <dt>Tamanho da grade</dt>
                <dd>{formatInteger(draw.totalNumbers)} números</dd>
              </div>
              <div className="detail-list__row">
                <dt>Endereço na vitrine</dt>
                <dd>
                  <code>/sorteio/{draw.slug}</code>
                </dd>
              </div>
              <div className="detail-list__row">
                <dt>
                  <CalendarDays size={14} aria-hidden="true" /> Data do sorteio
                </dt>
                <dd>{dataSorteio ?? <span className="subtle">Não definida</span>}</dd>
              </div>
              <div className="detail-list__row">
                <dt>Criado em</dt>
                <dd>{formatDateTime(draw.createdAt)}</dd>
              </div>
            </dl>
          </div>
        </div>
      </section>

      {draw.description && (
        <section className="section">
          <div className="section__head">
            <h2 className="section__title">Descrição</h2>
          </div>
          <div className="card">
            <div className="card__body">
              <p className="detail-text">{draw.description}</p>
            </div>
          </div>
        </section>
      )}

      {!SEM_VITRINE.includes(draw.status) && (
        <section className="section">
          <div className="section__head">
            <h2 className="section__title">Números ocupados</h2>
            <span className="section__hint">
              Reservados, aguardando pagamento e pagos
            </span>
          </div>

          {numeros.status === 'loading' && (
            <div className="card">
              <div className="card__body">
                <span className="skeleton skeleton--block" style={{ display: 'block' }} />
              </div>
            </div>
          )}

          {numeros.status === 'error' && (
            <ErrorPanel
              error={numeros.error}
              onRetry={numeros.reload}
              title="Não foi possível carregar os números"
            />
          )}

          {numeros.status === 'ready' && numeros.data && (
            <div className="card">
              <div className="card__body">
                {numeros.data.taken.length === 0 ? (
                  <p className="muted">
                    Nenhum número foi reservado ou vendido ainda.
                  </p>
                ) : (
                  <>
                    <ul className="legend" style={{ marginBottom: 16 }}>
                      <li className="legend__item">
                        <span className="legend__swatch is-reserved" aria-hidden="true" />
                        Reservado
                      </li>
                      <li className="legend__item">
                        <span className="legend__swatch is-pending" aria-hidden="true" />
                        Aguardando pagamento
                      </li>
                      <li className="legend__item">
                        <span className="legend__swatch is-paid" aria-hidden="true" />
                        Pago
                      </li>
                    </ul>

                    <ul className="taken-list">
                      {numeros.data.taken.map((item) => (
                        <li
                          key={item.number}
                          className={`taken-number is-${item.status.toLowerCase()}`}
                        >
                          <span className="sr-only">
                            {item.status === 'PAGO'
                              ? 'Pago: '
                              : item.status === 'PENDENTE'
                                ? 'Aguardando pagamento: '
                                : 'Reservado: '}
                          </span>
                          {formatNumberLabel(item.number, numeros.data!.labelDigits)}
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </div>
            </div>
          )}
        </section>
      )}

      <ResultSection
        drawId={id}
        status={draw.status}
        onChanged={() => {
          sorteio.reload();
        }}
      />

      {can('payment:read:status') && (
        <BuyersSection drawId={id} labelDigits={labelDigitsForGridSize(draw.totalNumbers)} />
      )}
    </>
  );
}
