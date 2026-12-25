# Instagram: Reels agendados, resultados e direct automático

Tudo fica em `/admin`:

- **Reels do Instagram:** envie vários vídeos de uma vez, agende e veja visualizações, alcance, curtidas, comentários, salvos, envios e directs de cada post. Os posts feitos fora do app também aparecem.
- **Direct automático:** quem comenta uma palavra-chave recebe um direct e uma resposta pública, que alterna entre os textos cadastrados. Começa desligado.

Sem a conexão com a Meta, dá para enviar vídeos e agendar, mas nada é publicado. O envio dos vídeos usa o Cloudinary, com `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` e `CLOUDINARY_API_SECRET` configurados.

## Conectar

Como o app atende só o seu perfil, o [acesso padrão](https://developers.facebook.com/documentation/instagram-platform/overview) basta. Não é preciso verificar a empresa.

1. Criar um app em [developers.facebook.com](https://developers.facebook.com/apps) com o produto **Instagram** e o login do Instagram, e adicionar a conta @budge.tracker.
2. Gerar o token da conta com `instagram_business_basic`, `instagram_business_content_publish`, `instagram_business_manage_insights`, `instagram_business_manage_comments` e `instagram_business_manage_messages`.
3. Configurar na Vercel e publicar de novo:
   - `INSTAGRAM_ACCOUNT_ID`: o id da conta profissional, que aparece ao gerar o token
   - `INSTAGRAM_ACCESS_TOKEN`: o token
   - `INSTAGRAM_APP_SECRET`: a chave secreta do app do Instagram
4. Em `/admin`, clicar em **Atualizar agora** no quadro dos Reels. Os posts do perfil devem aparecer.

O token [vale 60 dias](https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-instagram-login/business-login). O app o renova toda segunda-feira e guarda o novo cifrado no banco. Trocar a variável na Vercel vale por cima.

## Trocar a automação da Meta pela do app

> **Só uma por vez.** Com as duas ligadas, a mesma pessoa pode receber dois directs.

O app procura comentários novos a cada 5 minutos nos 20 posts mais recentes. A Meta não documenta se o acesso padrão mostra quem comentou, então teste antes: desligue a automação da Meta, ligue em `/admin` e comente com outra conta. Se nada chegar, volte para a da Meta.

Para o direct sair na hora, em vez de em até 5 minutos, a Meta exige [acesso avançado](https://developers.facebook.com/docs/instagram-platform/webhooks), com verificação da empresa. Depois disso, defina `INSTAGRAM_VERIFY_TOKEN`, cadastre o webhook `https://www.budget-tracker.com.br/api/instagram/webhook` com a mesma frase e assine o campo `comments`.

## Enviar vários Reels

Em **Adicionar vídeos**, escolha os vídeos e, se houver, o `legendas.json` junto:

```json
[{ "file": "reel-01.mp4", "caption": "Texto do post. Comente GUIA e receba o guia." }]
```

Os vídeos entram na fila pela ordem do nome. Com a data do primeiro e o intervalo, todos saem agendados.

## Limites

- Reels: MP4 ou MOV, de preferência 9:16. A Meta aceita [100 posts por dia](https://developers.facebook.com/docs/instagram-platform/content-publishing/) pela API.
- A publicação sai em até 5 minutos depois da hora marcada, mais o tempo de a Meta preparar o vídeo. Um post com mais de 3 horas de atraso não sai: ele volta para você escolher outra data.
- Os números chegam da Meta com [até 48 horas de atraso](https://developers.facebook.com/documentation/instagram-platform/reference/instagram-media/insights) e são atualizados de hora em hora nos 50 posts mais novos.
- A Meta aceita [um direct por comentário, em até 7 dias](https://developers.facebook.com/documentation/instagram-platform/private-replies). O app manda no máximo um por pessoa a cada 24 horas, e só para comentários feitos depois de ligar.
- O texto do direct tem até [1000 bytes](https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-instagram-login/messaging-api.md). Letras com acento ocupam 2, e emojis, 4 ou mais.
- O app guarda o @ de quem comentou, a palavra, o post e a situação do envio. O texto do comentário não é guardado.
