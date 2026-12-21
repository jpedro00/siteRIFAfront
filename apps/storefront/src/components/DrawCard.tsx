import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { formatCents, type PublicDrawSummary } from '@clubedarifa/shared';
import { PrizeImage } from './PrizeImage.tsx';
import { PromoNote } from './PromoNote.tsx';
import { ProgressBar } from './ProgressBar.tsx';
import { StatusBadge } from './StatusBadge.tsx';
import { useAppPaths } from '../state/MarketplaceScope.tsx';
import { useInView } from '../hooks/useInView.ts';

/**
 * Cartao de sorteio na listagem.
 *
 * O cartao inteiro e clicavel, mas o link de verdade e o do titulo: um
 * `<article>` com `onClick` nao recebe foco, nao responde ao Enter e nao
 * aparece na lista de links do leitor de tela. A area extra e conveniencia
 * para o mouse — o `::after` esticado sobre o cartao pertence ao <a>, que
 * continua sendo um link honesto.
 */
export function DrawCard({
  draw,
  tenantSlug = null,
  creatorName = null,
}: {
  draw: PublicDrawSummary;
  /** No marketplace, de qual comunidade e a rifa (vai no caminho do link). */
  tenantSlug?: string | null;
  creatorName?: string | null;
}) {
  const paths = useAppPaths();
  const [ref, visto] = useInView<HTMLElement>();
  return (
    <article ref={ref} className={`card card--interactive draw-card reveal${visto ? ' is-visible' : ''}`}>
      <PrizeImage url={draw.prizeImageUrl} alt={draw.prizeName} />

      <div className="card__body stack stack--sm">
        <div className="row row--between">
          <StatusBadge status={draw.status} />
          <span className="draw-card__price">{formatCents(draw.unitPriceCents)}</span>
        </div>
        <PromoNote draw={draw} />

        <h3 className="draw-card__title">
          <Link className="draw-card__link" to={paths.draw(draw.slug, tenantSlug)}>
            {draw.prizeName}
          </Link>
        </h3>

        <p className="draw-card__subtitle">{draw.title}</p>
        {creatorName && <p className="draw-card__creator">por {creatorName}</p>}

        <ProgressBar paid={draw.paidCount} total={draw.totalNumbers} />

        <span className="draw-card__cta" aria-hidden="true">
          Ver sorteio
          <ArrowRight size={14} />
        </span>
      </div>
    </article>
  );
}
