import type { TourPageId } from './tour-pages'

export type TourLanguage = 'pt' | 'en' | 'es'
type Copy = [pt: string, en: string, es: string]
type TourStep = { target: string; title: Copy; content: Copy }

const step = (target: string, title: Copy, content: Copy): TourStep => ({ target, title, content })
const definitions: Record<TourPageId, { intro: Copy; steps: TourStep[] }> = {
  home: {
    intro: ['Este é o seu painel financeiro. Vamos conhecer os principais atalhos.', 'This is your financial dashboard. Let’s look at the main shortcuts.', 'Este es tu panel financiero. Veamos los accesos principales.'],
    steps: [
      step('[data-tour="home-actions"]', ['Movimente seu dinheiro', 'Move your money', 'Mueve tu dinero'], ['Registre um depósito ou uma retirada. Você também pode importar a fatura do cartão.', 'Record a deposit or withdrawal. You can also import a card statement.', 'Registra un depósito o un retiro. También puedes importar el estado de la tarjeta.']),
      step('[data-tour="home-overview"]', ['Visão geral', 'Overview', 'Resumen'], ['Escolha o período e consulte contas, cartões e categorias sem perder os detalhes.', 'Choose a date range and review accounts, cards, and categories.', 'Elige un período y revisa cuentas, tarjetas y categorías.']),
      step('[data-tour="home-history"]', ['Histórico', 'History', 'Historial'], ['Acompanhe a evolução de entradas e retiradas ao longo do tempo.', 'Track deposits and withdrawals over time.', 'Sigue los depósitos y retiros a lo largo del tiempo.']),
    ],
  },
  transactions: {
    intro: ['Aqui você encontra todos os lançamentos e as ferramentas para revisá-los.', 'Find all transactions and tools to review them here.', 'Aquí encontrarás todos los movimientos y las herramientas para revisarlos.'],
    steps: [
      step('[data-tour="transactions-period"]', ['Período e filtro salvo', 'Date range and saved filter', 'Período y filtro guardado'], ['Escolha as datas que quer analisar e salve o filtro para a próxima visita.', 'Choose the dates to analyze and save the filter for later.', 'Elige las fechas y guarda el filtro para la próxima visita.']),
      step('[data-tour="transactions-list"]', ['Revise e organize', 'Review and organize', 'Revisa y organiza'], ['Filtre por categoria, tipo e status; selecione lançamentos e exporte quando precisar.', 'Filter by category, type, and status; select and export transactions.', 'Filtra por categoría, tipo y estado; selecciona y exporta movimientos.']),
    ],
  },
  assistant: {
    intro: ['O Monny reúne análises, sugestões e seus assistentes financeiros.', 'Monny brings together insights, suggestions, and your financial assistants.', 'Monny reúne análisis, consejos y tus asistentes financieros.'],
    steps: [
      step('[data-tour="assistant-custom"]', ['Seus assistentes', 'Your assistants', 'Tus asistentes'], ['Crie lembretes e acompanhe limites de orçamento.', 'Create reminders and track budget limits.', 'Crea recordatorios y controla límites de presupuesto.']),
      step('[data-tour="assistant-summary"]', ['Diagnóstico rápido', 'Quick overview', 'Resumen rápido'], ['Veja médias de entradas, retiradas, saldo e economia possível.', 'See average deposits, withdrawals, balance, and possible savings.', 'Consulta promedios de ingresos, retiros, saldo y ahorro posible.']),
      step('[data-tour="assistant-chat"]', ['Converse com o Monny', 'Talk with Monny', 'Habla con Monny'], ['Faça perguntas sobre suas finanças. O consumo de créditos aparece antes de começar.', 'Ask about your finances. Credit usage is shown before you start.', 'Pregunta sobre tus finanzas. Verás el costo en créditos antes de empezar.']),
    ],
  },
  chat: {
    intro: ['Esta é a conversa com o Monny. Suas mensagens e respostas ficam no histórico.', 'This is your conversation with Monny. Messages stay in your history.', 'Esta es tu conversación con Monny. Los mensajes quedan en el historial.'],
    steps: [step('[data-tour="page"]', ['Pergunte ao Monny', 'Ask Monny', 'Pregunta a Monny'], ['Escreva sua dúvida ou use os recursos de voz disponíveis no seu plano.', 'Type a question or use the voice features available on your plan.', 'Escribe tu pregunta o usa las funciones de voz de tu plan.'])],
  },
  savings: {
    intro: ['O Cofrinho acompanha seus objetivos e mostra quanto falta para cada um.', 'Savings goals show your progress and what remains for each goal.', 'El Cofrinito muestra tu progreso y lo que falta para cada meta.'],
    steps: [
      step('[data-tour="savings-create"]', ['Novo objetivo', 'New goal', 'Nueva meta'], ['Defina um valor e um prazo para começar a guardar.', 'Set a target amount and deadline to start saving.', 'Define un importe y una fecha para empezar a ahorrar.']),
      step('[data-tour="savings-summary"]', ['Seu progresso', 'Your progress', 'Tu progreso'], ['Veja o total guardado, os objetivos ativos e quanto guardar por mês.', 'See the total saved, active goals, and monthly amount needed.', 'Consulta el total ahorrado, las metas activas y el importe mensual.']),
      step('[data-tour="savings-goals"]', ['Movimente cada objetivo', 'Manage each goal', 'Gestiona cada meta'], ['Em cada cartão você pode guardar ou retirar dinheiro e acompanhar o prazo.', 'On each goal card, save or withdraw money and track the deadline.', 'En cada tarjeta puedes ahorrar o retirar dinero y seguir la fecha límite.']),
    ],
  },
  friends: {
    intro: ['Aqui você convida amigos, guarda dinheiro junto e divide contas.', 'Invite friends, save together, and split bills here.', 'Aquí invitas a amigos, ahorras en conjunto y divides cuentas.'],
    steps: [
      step('[data-tour="friends-actions"]', ['Convide e divida', 'Invite and split', 'Invita y divide'], ['Mande um convite por link ou pela busca, ou divida uma conta que você pagou.', 'Send an invite by link or search, or split a bill you paid.', 'Envía una invitación por enlace o búsqueda, o divide una cuenta que pagaste.']),
      step('[data-tour="friends-bills"]', ['Contas divididas', 'Split bills', 'Cuentas divididas'], ['Veja quem ainda deve, avise que pagou e confirme o que recebeu.', 'See who still owes, say you paid, and confirm what you received.', 'Mira quién debe, avisa que pagaste y confirma lo que recibiste.']),
      step('[data-tour="friends-username"]', ['Seu @', 'Your @', 'Tu @'], ['Escolha um @ para seus amigos encontrarem você. Sem ele, você não aparece na busca.', 'Pick an @ so friends can find you. Without it, you do not show up in search.', 'Elige un @ para que te encuentren. Sin él, no apareces en la búsqueda.']),
    ],
  },
  compare: {
    intro: ['Compare preços de produtos e serviços usando os dados compartilhados pela comunidade.', 'Compare product and service prices using community-shared data.', 'Compara precios de productos y servicios con datos compartidos por la comunidad.'],
    steps: [
      step('[data-tour="compare-sharing"]', ['Compartilhamento', 'Sharing', 'Compartir'], ['Controle se seus preços participam da comparação. Você pode desligar quando quiser.', 'Choose whether your prices contribute to comparisons. You can turn this off anytime.', 'Elige si tus precios participan en la comparación. Puedes desactivarlo cuando quieras.']),
      step('[data-tour="compare-location"]', ['Lojas próximas', 'Nearby stores', 'Tiendas cercanas'], ['Use sua localização aproximada para calcular distância e encontrar lojas próximas.', 'Use an approximate location to calculate distance and find nearby stores.', 'Usa una ubicación aproximada para calcular distancias y buscar tiendas.']),
      step('[data-tour="compare-map"]', ['Mapa', 'Map', 'Mapa'], ['Explore as lojas no mapa e escolha onde quer comparar.', 'Explore stores on the map and choose where to compare.', 'Explora las tiendas en el mapa y elige dónde comparar.']),
      step('[data-tour="compare-search"]', ['Busca e lista', 'Search and list', 'Búsqueda y lista'], ['Busque um item ou monte sua lista de compras para comparar os valores.', 'Search for an item or build a shopping list to compare prices.', 'Busca un artículo o crea una lista de compras para comparar precios.']),
    ],
  },
  manage: {
    intro: ['Gerencie suas preferências, conexões, cartões e categorias.', 'Manage preferences, connections, cards, and categories.', 'Gestiona preferencias, conexiones, tarjetas y categorías.'],
    steps: [
      step('[data-tour="manage-region"]', ['País e idioma', 'Country and language', 'País e idioma'], ['Escolha o idioma e o formato regional do aplicativo.', 'Choose the app language and regional format.', 'Elige el idioma y el formato regional de la aplicación.']),
      step('[data-tour="manage-currency"]', ['Moeda', 'Currency', 'Moneda'], ['Defina a moeda padrão para novos lançamentos.', 'Set the default currency for new transactions.', 'Define la moneda predeterminada para nuevos movimientos.']),
      step('[data-tour="manage-cards"]', ['Cartões', 'Cards', 'Tarjetas'], ['Cadastre e edite limites, fechamento e vencimento de cada cartão.', 'Add and edit card limits, closing dates, and due dates.', 'Agrega y edita límites y fechas de cierre y vencimiento.']),
      step('[data-tour="manage-categories"]', ['Categorias', 'Categories', 'Categorías'], ['Organize depósitos e retiradas com categorias próprias.', 'Organize deposits and withdrawals with your own categories.', 'Organiza ingresos y retiros con tus propias categorías.']),
    ],
  },
  settings: {
    intro: ['Aqui você ajusta sua conta, notificações e aparência.', 'Adjust your account, notifications, and appearance here.', 'Aquí ajustas tu cuenta, notificaciones y apariencia.'],
    steps: [step('[data-tour="settings-appearance"]', ['Aparência', 'Appearance', 'Apariencia'], ['Alterne entre claro, escuro ou sistema e escolha a cor de destaque. A escolha é salva na sua conta.', 'Switch between light, dark, or system mode and pick an accent color. Your choice is saved to your account.', 'Cambia entre claro, oscuro o sistema y elige un color. La elección se guarda en tu cuenta.'])],
  },
  notifications: {
    intro: ['Consulte os alertas recentes dos seus orçamentos.', 'Review recent alerts from your budgets.', 'Consulta las alertas recientes de tus presupuestos.'],
    steps: [step('[data-tour="page"]', ['Avisos', 'Alerts', 'Avisos'], ['Leia, marque como lidos e ajuste os canais de notificação nas configurações.', 'Read and mark alerts as read, then configure delivery in Settings.', 'Lee y marca avisos como leídos y configura los canales en Ajustes.'])],
  },
  plans: {
    intro: ['Confira os planos, créditos e recursos disponíveis para sua conta.', 'Review plans, credits, and features available to your account.', 'Consulta planes, créditos y funciones disponibles para tu cuenta.'],
    steps: [step('[data-tour="page"]', ['Planos e créditos', 'Plans and credits', 'Planes y créditos'], ['Compare os benefícios antes de escolher um plano ou gerenciar sua assinatura.', 'Compare benefits before choosing a plan or managing a subscription.', 'Compara beneficios antes de elegir un plan o gestionar una suscripción.'])],
  },
  admin: {
    intro: ['Este painel reúne as ferramentas administrativas da aplicação.', 'This dashboard contains the app administration tools.', 'Este panel reúne las herramientas de administración.'],
    steps: [step('[data-tour="page"]', ['Administração', 'Administration', 'Administración'], ['Acompanhe usuários, uso e indicadores operacionais.', 'Track users, usage, and operational metrics.', 'Sigue usuarios, uso e indicadores operativos.'])],
  },
  wizard: {
    intro: ['Vamos configurar sua conta para começar a usar o painel.', 'Let’s set up your account to start using the dashboard.', 'Configuremos tu cuenta para empezar a usar el panel.'],
    steps: [
      step('[data-tour="wizard-region"]', ['País e idioma', 'Country and language', 'País e idioma'], ['Ajuste o idioma e o formato das datas.', 'Set your language and date format.', 'Configura el idioma y el formato de fechas.']),
      step('[data-tour="wizard-account"]', ['Conta ou cartão', 'Account or card', 'Cuenta o tarjeta'], ['Cadastre pelo menos uma conta ou cartão para abrir o painel.', 'Add at least one account or card to unlock the dashboard.', 'Añade al menos una cuenta o tarjeta para abrir el panel.']),
      step('[data-tour="wizard-diagnosis"]', ['Diagnóstico', 'Financial checkup', 'Diagnóstico'], ['Responda ao quiz para conhecer sua situação financeira.', 'Take the quiz to understand your finances.', 'Responde el cuestionario para conocer tus finanzas.']),
    ],
  },
  diagnosis: {
    intro: ['Aqui fica o seu diagnóstico financeiro.', 'Your financial checkup lives here.', 'Aquí está tu diagnóstico financiero.'],
    steps: [step('[data-tour="page"]', ['Seu diagnóstico', 'Your checkup', 'Tu diagnóstico'], ['Responda ao quiz e, com o diagnóstico na conta, acompanhe cada passo do plano.', 'Take the quiz and, once the checkup is in your account, follow each step of the plan.', 'Responde el cuestionario y, con el diagnóstico en tu cuenta, sigue cada paso del plan.'])],
  },
  trail: {
    intro: ['Esta é a trilha para conhecer o app na prática.', 'This trail shows you the app by using it.', 'Este es el recorrido para conocer la app en la práctica.'],
    steps: [step('[data-tour="trail-now"]', ['Um passo por vez', 'One step at a time', 'Un paso a la vez'], ['Faça o passo mostrado aqui para ganhar uma conquista e abrir o próximo.', 'Complete the step shown here to earn an achievement and open the next one.', 'Completa el paso que aparece aquí para ganar un logro y abrir el siguiente.'])],
  },
  achievements: {
    intro: ['Aqui ficam a sua sequência de dias e as suas conquistas.', 'Your day streak and achievements live here.', 'Aquí están tu racha de días y tus logros.'],
    steps: [
      step('[data-tour="achievements-streak"]', ['Sua sequência', 'Your streak', 'Tu racha'], ['Crie uma transação por dia para o fogo do Monny crescer.', 'Create a transaction every day to grow Monny’s fire.', 'Crea una transacción cada día para que crezca el fuego de Monny.']),
      step('[data-tour="achievements-calendar"]', ['Seu mês, dia a dia', 'Your month, day by day', 'Tu mes, día a día'], ['Toque em um dia para ver o resumo dele. O Monny mostra quanto da renda sobrou no mês.', 'Tap a day to see its summary. Monny shows how much of your income is left this month.', 'Toca un día para ver su resumen. Monny muestra cuánto de tus ingresos sobró en el mes.']),
      step('[data-tour="achievements-list"]', ['Conquistas', 'Achievements', 'Logros'], ['Veja o que você já desbloqueou e quanto falta para as próximas.', 'See what you have unlocked and how close you are to the next ones.', 'Mira lo que ya desbloqueaste y cuánto falta para los próximos.']),
    ],
  },
}

export function tourDefinition(page: TourPageId, language: TourLanguage) {
  const index = language === 'en' ? 1 : language === 'es' ? 2 : 0
  const definition = definitions[page]
  return {
    intro: definition.intro[index],
    steps: definition.steps.map(({ target, title, content }) => ({
      target,
      title: title[index],
      content: content[index],
    })),
  }
}
