# Ligar o direct automático do Instagram pelo app

Quando alguém comenta uma das palavras-chave em um post, o app envia um direct. As palavras, o texto, o botão de ligar e o histórico ficam em `/admin`. O envio começa desligado e só pode ser ligado com as quatro variáveis abaixo.

> **Só uma automação por vez.** Antes de ligar esta, desligue a da Meta ("Comment to message"). Com as duas, a mesma pessoa pode receber dois directs.

## O que falta na Meta

1. Criar um app em [developers.facebook.com](https://developers.facebook.com/apps) com o produto **Instagram** e o login do Instagram, e adicionar a conta @budge.tracker.
2. Gerar o token de acesso da conta com as permissões `instagram_business_basic` e `instagram_business_manage_comments`.
3. Configurar na Vercel e publicar de novo:
   - `INSTAGRAM_ACCOUNT_ID`: o id da conta profissional, que aparece ao gerar o token
   - `INSTAGRAM_ACCESS_TOKEN`: o token
   - `INSTAGRAM_APP_SECRET`: a chave secreta que assina os avisos do webhook
   - `INSTAGRAM_VERIFY_TOKEN`: uma frase secreta inventada por você
4. Cadastrar o webhook `https://www.budget-tracker.com.br/api/instagram/webhook` com a mesma frase, assinar o campo `comments` e ativar a assinatura para a conta.
5. Verificar a empresa e pedir o **acesso avançado**. Sem ele e sem o app publicado, a Meta [não avisa dos comentários](https://developers.facebook.com/docs/instagram-platform/webhooks).
6. Desligar a automação da Meta, ligar em `/admin` e comentar em um post com outra conta para testar.

## Limites

- A Meta aceita [um direct por comentário, em até 7 dias](https://developers.facebook.com/documentation/instagram-platform/private-replies). Comentários feitos com o envio desligado não são respondidos depois.
- O app manda no máximo um direct por pessoa a cada 24 horas, mesmo que ela comente em vários posts.
- O texto tem até [1000 bytes](https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-instagram-login/messaging-api.md). Letras com acento ocupam 2, e emojis, 4 ou mais.
- O token [vale 60 dias](https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-instagram-login/business-login) e o app ainda não o renova sozinho. Vencido, os envios aparecem em `/admin` como falha.
- O app guarda o @ de quem comentou, a palavra e a situação do envio. O texto do comentário não é guardado.
