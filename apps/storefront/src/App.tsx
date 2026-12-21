import { Suspense } from 'react';
import { Link, Navigate, Route, Routes, useParams } from 'react-router-dom';
import { RedirectKeepingSearch } from './components/RedirectKeepingSearch.tsx';
import { IS_CENTRAL, LEGACY_TENANT_SLUG } from './lib/mode.ts';
import { MarketplaceScope } from './state/MarketplaceScope.tsx';
import { CreatorPage, MarketplaceDrawsPage, MarketplaceHomePage } from './pages/MarketplacePages.tsx';
import { StorefrontProvider, useStorefront } from './state/SessionProvider.tsx';
import { PublicHeader } from './components/PublicHeader.tsx';
import { PublicFooter } from './components/PublicFooter.tsx';
import { ScrollToTop } from './components/ScrollToTop.tsx';
import { ErrorState, Loading, NotFoundState } from './components/States.tsx';
import { HomePage } from './pages/HomePage.tsx';
import { DrawsPage } from './pages/DrawsPage.tsx';
import { DrawPage } from './pages/DrawPage.tsx';
import { lazyNamed } from './lib/lazyPage.ts';
import { accentStyle } from './lib/brand.ts';

// Paginas fora do caminho de entrada (compra, conta, institucionais) so carregam quando visitadas.
const CheckoutPage = lazyNamed(() => import('./pages/CheckoutPage.tsx'), 'CheckoutPage');
const OrderPage = lazyNamed(() => import('./pages/OrderPage.tsx'), 'OrderPage');
const ResultPage = lazyNamed(() => import('./pages/ResultPage.tsx'), 'ResultPage');
const AccountPage = lazyNamed(() => import('./pages/AccountPage.tsx'), 'AccountPage');
const RegisterPage = lazyNamed(() => import('./pages/RegisterPage.tsx'), 'RegisterPage');
const CreatorOnboardingPage = lazyNamed(
  () => import('./pages/CreatorOnboardingPage.tsx'),
  'CreatorOnboardingPage',
);
const InstitutionalPage = lazyNamed(() => import('./pages/InstitutionalPage.tsx'), 'InstitutionalPage');
const ForgotPasswordPage = lazyNamed(() => import('./pages/PasswordPages.tsx'), 'ForgotPasswordPage');
const ResetPasswordPage = lazyNamed(() => import('./pages/PasswordPages.tsx'), 'ResetPasswordPage');
const PrivacyPage = lazyNamed(() => import('./pages/LegalPages.tsx'), 'PrivacyPage');
const SupportPage = lazyNamed(() => import('./pages/LegalPages.tsx'), 'SupportPage');
const TermsPage = lazyNamed(() => import('./pages/LegalPages.tsx'), 'TermsPage');

/**
 * Vitrine da comunidade.
 *
 * O QUE MUDOU E POR QUE
 * ---------------------
 * A barra lateral fixa saiu. Ela era herança de painel administrativo e
 * custava caro na tela que precisa vender: roubava largura no desktop,
 * empilhava navegacao acima do produto no celular e dava a uma pagina de
 * compra a aparencia de ferramenta interna.
 *
 * Saiu junto tudo que falava de fase, roadmap ou area "prevista". Quem chega
 * aqui quer comprar um numero; ler que parte do site pertence a uma fase
 * futura so informa que o lugar nao esta pronto.
 *
 * O que entrou: cabecalho publico, conteudo em largura total e rodape.
 */
/** `/sorteio/:slug...` (modo por comunidade) -> `/rifa/<comunidade herdeira>/:slug...`, so se configurada. */
function LegacyDrawRedirect({ to }: { to: string }) {
  const { slug = '' } = useParams<{ slug: string }>();
  if (!LEGACY_TENANT_SLUG) return <Navigate to="/sorteios" replace />;
  return <Navigate to={`/rifa/${LEGACY_TENANT_SLUG}/${slug}${to}`} replace />;
}

function Shell() {
  const { tenantStatus, tenant, tenantError, reloadTenant } = useStorefront();

  if (tenantStatus === 'loading') {
    return (
      <main className="container page">
        <Loading label="Carregando a comunidade…" />
      </main>
    );
  }

  // Comunidade inexistente NAO e falha do sistema — e endereco errado. A
  // mensagem fala do link, que e a unica coisa sob o controle de quem leu.
  if (tenantStatus === 'not_found') {
    return (
      <main className="container page">
        <NotFoundState
          title="Comunidade não encontrada"
          message="Este endereço não corresponde a nenhuma comunidade. Confira o link que você usou."
        />
      </main>
    );
  }

  if (tenantStatus === 'error' || (!tenant && !IS_CENTRAL)) {
    return (
      <main className="container page">
        <ErrorState
          error={tenantError}
          onRetry={reloadTenant}
          title="Não foi possível carregar esta comunidade"
        />
      </main>
    );
  }

  return (
    <div className="site" style={IS_CENTRAL ? undefined : accentStyle(tenant?.colors['primary'])}>
      <ScrollToTop />

      <a className="skip-link" href="#conteudo">
        Ir para o conteúdo
      </a>

      <PublicHeader />

      <main className="site__main" id="conteudo">
        <Suspense fallback={<Loading />}>
        <Routes>
          <Route path="/" element={IS_CENTRAL ? <MarketplaceHomePage /> : <HomePage />} />
          <Route path="/sorteios" element={IS_CENTRAL ? <MarketplaceDrawsPage /> : <DrawsPage />} />
          {IS_CENTRAL ? (
            <>
              <Route path="/criador/:tenantSlug" element={<CreatorPage />} />
              <Route path="/rifa/:tenantSlug" element={<MarketplaceScope />}>
                <Route path=":slug" element={<DrawPage />} />
                <Route path=":slug/checkout" element={<CheckoutPage />} />
                <Route path=":slug/resultado" element={<ResultPage />} />
                <Route path="pedido/:id" element={<OrderPage />} />
              </Route>
              {/* Links antigos (/sorteio/:slug) seguem funcionando se houver comunidade herdeira. */}
              <Route path="/sorteio/:slug" element={<LegacyDrawRedirect to="" />} />
              <Route path="/sorteio/:slug/checkout" element={<LegacyDrawRedirect to="/checkout" />} />
              <Route path="/sorteio/:slug/resultado" element={<LegacyDrawRedirect to="/resultado" />} />
            </>
          ) : (
            <>
              <Route path="/sorteio/:slug" element={<DrawPage />} />
              <Route path="/sorteio/:slug/checkout" element={<CheckoutPage />} />
              <Route path="/sorteio/:slug/resultado" element={<ResultPage />} />
              <Route path="/pedido/:id" element={<OrderPage />} />
            </>
          )}
          <Route path="/quero-criar-rifas" element={<CreatorOnboardingPage />} />
          <Route path="/entrar" element={<RedirectKeepingSearch to="/conta" />} />
          <Route path="/conta" element={<AccountPage />} />
          <Route path="/cadastro" element={<RegisterPage />} />
          <Route path="/p/:key" element={<InstitutionalPage />} />
          <Route path="/privacidade" element={<PrivacyPage />} />
          <Route path="/termos" element={<TermsPage />} />
          <Route path="/suporte" element={<SupportPage />} />
          <Route path="/esqueci-senha" element={<ForgotPasswordPage />} />
          <Route path="/redefinir-senha" element={<ResetPasswordPage />} />
          <Route
            path="*"
            element={
              <div className="container page">
                <NotFoundState
                  action={
                    <Link className="btn btn--primary" to="/">
                      Ir para o início
                    </Link>
                  }
                />
              </div>
            }
          />
        </Routes>
        </Suspense>
      </main>

      <PublicFooter />
    </div>
  );
}

export function App() {
  return (
    <StorefrontProvider>
      <Shell />
    </StorefrontProvider>
  );
}
