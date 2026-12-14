import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useDocumentMeta } from '../hooks/useDocumentMeta.ts';
import { PLATFORM_NAME } from '../lib/mode.ts';

/**
 * Termos, privacidade e suporte DA PLATAFORMA (as paginas `/p/:key` sao de cada comunidade).
 *
 * O texto descreve o que o sistema faz de fato. E uma MINUTA: precisa de revisao juridica
 * antes da operacao comercial (ver `LAUNCH_CHECKLIST.md` no repositorio do backend).
 * A identificacao do responsavel vem do ambiente; sem ela a pagina diz que falta.
 */
function env(nome: string): string | null {
  const valor = import.meta.env[nome] as string | undefined;
  return valor?.trim() ? valor.trim() : null;
}

const OPERADOR = env('VITE_OPERATOR_NAME');
const CNPJ = env('VITE_OPERATOR_CNPJ');
const CONTATO = env('VITE_SUPPORT_EMAIL');

function Contato() {
  return CONTATO ? (
    <a href={`mailto:${CONTATO}`}>{CONTATO}</a>
  ) : (
    <>o canal de atendimento ainda não publicado pela plataforma</>
  );
}

function Pagina({ titulo, children }: { titulo: string; children: ReactNode }) {
  useDocumentMeta({ title: `${titulo} · ${PLATFORM_NAME}`, description: null });
  return (
    <div className="container page institutional">
      <Link className="back-link" to="/">
        Voltar ao início
      </Link>
      <article className="prose institutional__body institutional__body--legal">
        <h1 className="draw-page__title">{titulo}</h1>
        {children}
        <p className="muted">
          Responsável pela plataforma: {OPERADOR ?? 'a identificar antes do lançamento'}
          {CNPJ ? ` · CNPJ ${CNPJ}` : ''}
        </p>
      </article>
    </div>
  );
}

export function PrivacyPage() {
  return (
    <Pagina titulo="Política de privacidade">
      <h2>Quais dados são coletados</h2>
      <p>
        No cadastro: nome, e-mail e senha (guardada apenas como hash). Na compra: nome, telefone e,
        se você informar, e-mail. Por segurança: endereço IP, navegador e registro das ações na conta.
      </p>
      <h2>Para que são usados</h2>
      <p>
        Registrar o pedido, confirmar o pagamento, avisar o contemplado, prevenir fraude e cumprir
        obrigações legais. Mensagens promocionais só com o seu consentimento, pedido à parte.
      </p>
      <h2>Com quem são compartilhados</h2>
      <p>
        Com o organizador do sorteio que você comprou, com o provedor de pagamento que processa o
        PIX e com os provedores de hospedagem e e-mail que operam o serviço. Não vendemos dados.
      </p>
      <h2>O que fica público</h2>
      <p>
        O resultado mostra o nome do contemplado mascarado. Se o organizador exibir a lista de
        compradores, aparecem apenas o primeiro nome, a inicial do sobrenome e a quantidade.
      </p>
      <h2>Seus direitos (LGPD)</h2>
      <p>
        Você pode pedir confirmação, acesso, correção, portabilidade, anonimização ou exclusão dos
        seus dados, e revogar consentimentos. Registros de compra e de auditoria podem ser mantidos
        pelo prazo exigido em lei. Peça por <Contato />.
      </p>
      <h2>Cookies</h2>
      <p>Usamos somente o cookie de sessão, necessário para você continuar conectado.</p>
    </Pagina>
  );
}

export function TermsPage() {
  return (
    <Pagina titulo="Termos de uso">
      <h2>O que a plataforma faz</h2>
      <p>
        Oferece a organizadores a página do sorteio, a reserva de números, o registro dos pedidos e
        a publicação do resultado. Cada sorteio tem organizador e regulamento próprios.
      </p>
      <h2>Autorização legal</h2>
      <p>
        No Brasil, sorteio com venda de números só é permitido a entidades beneficentes com
        autorização prévia. O organizador responde pela autorização, pela entrega do prêmio e pelo
        cumprimento do regulamento.
      </p>
      <h2>Quem pode participar</h2>
      <p>Somente maiores de 18 anos.</p>
      <h2>Reserva e pagamento</h2>
      <p>
        A reserva dura 30 minutos. O número só é seu depois que o provedor de pagamento confirma o
        PIX. Pagamento confirmado depois de o número ter outro dono deve ser devolvido.
      </p>
      <h2>Resultado</h2>
      <p>
        A apuração segue a regra do regulamento, com base na Loteria Federal. O retrato das vendas e
        a prova do resultado são publicados para conferência.
      </p>
      <h2>Contas</h2>
      <p>
        Mantenha sua senha em sigilo. Contas usadas para fraude ou abuso podem ser bloqueadas.
      </p>
    </Pagina>
  );
}

export function SupportPage() {
  return (
    <Pagina titulo="Ajuda e suporte">
      <h2>Sobre um sorteio específico</h2>
      <p>Fale com o organizador pelos contatos no rodapé da página da comunidade.</p>
      <h2>Sobre a sua conta, seus dados ou a plataforma</h2>
      <p>
        Escreva para <Contato />. Informe o código do pedido, se houver. Nunca envie a sua senha.
      </p>
      <h2>Perguntas frequentes</h2>
      <p>
        <strong>Paguei e o pedido segue pendente.</strong> A confirmação pode levar alguns minutos;
        abra o pedido novamente. Se persistir, escreva para o atendimento com o comprovante.
      </p>
      <p>
        <strong>Esqueci a senha.</strong> Use <Link to="/esqueci-senha">recuperar senha</Link>.
      </p>
    </Pagina>
  );
}
