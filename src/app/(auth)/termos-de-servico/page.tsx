import Link from "next/link";

export const metadata = { title: "Termos de Serviço | Budget Tracker" };

export default function TermsPage() {
  return (
    <article className="grid gap-5 rounded-3xl border border-[#413664] bg-[#16132b] p-6 text-sm leading-relaxed sm:p-8">
      <header>
        <h1 className="text-3xl font-bold tracking-tight">Termos de Serviço</h1>
        <p className="mt-2 text-[#c4badb]">Versão 1.0</p>
      </header>
      <section>
        <h2 className="mb-1 text-base font-semibold">Uso do Budget Tracker</h2>
        <p>
          O Budget Tracker ajuda a registrar receitas e despesas, acompanhar
          cartões e organizar metas financeiras. Confira os valores, categorias
          e lançamentos antes de usar essas informações para tomar decisões.
        </p>
      </section>
      <section>
        <h2 className="mb-1 text-base font-semibold">Conta e acesso</h2>
        <p>
          Ao criar uma conta, utilize informações corretas e mantenha seus meios
          de acesso protegidos. Use apenas contas e dados que você tenha
          autorização para acessar. Se suspeitar de acesso indevido, altere sua
          senha e procure o atendimento do serviço.
        </p>
      </section>
      <section>
        <h2 className="mb-1 text-base font-semibold">
          Faturas, alertas e integrações
        </h2>
        <p>
          Envie apenas faturas que você tenha autorização para usar. A leitura
          automática pode interpretar lançamentos incorretamente. Revise a
          prévia antes de confirmar uma importação. Alertas e integrações
          dependem dos canais habilitados e podem sofrer atrasos.
        </p>
      </section>
      <section>
        <h2 className="mb-1 text-base font-semibold">Dados e direitos</h2>
        <p>
          Os dados fornecidos ao Budget Tracker são usados para disponibilizar
          os recursos solicitados, como autenticação, organização financeira e
          notificações habilitadas. O aceite destes termos preserva os direitos
          previstos na legislação aplicável, inclusive os direitos dos titulares
          de dados pessoais.
        </p>
      </section>
      <section>
        <h2 className="mb-1 text-base font-semibold">
          Alterações destes termos
        </h2>
        <p>
          Quando houver mudanças, a versão atualizada será disponibilizada nesta
          página. Mudanças relevantes serão comunicadas pelo aplicativo antes de
          entrarem em vigor, quando aplicável.
        </p>
      </section>
      <Link
        className="text-violet-300 underline underline-offset-4"
        href="/sign-up"
      >
        Voltar ao cadastro
      </Link>
    </article>
  );
}
