# Ligar a agenda compartilhada (Firebase)

Sem este passo o site roda em **demonstração**: cada navegador só enxerga os próprios agendamentos, e o horário só vale depois que a loja responde no WhatsApp. O painel fica em `/painel/`, com a senha de `senhaDemo` no arquivo `js/config.js`. Essa senha é pública e não protege dados reais.

Com o Firebase ligado, todos os clientes veem as vagas de verdade e a loja acompanha pelo celular. O plano grátis (Spark) basta para começar. Leva uns 10 minutos.

1. **Criar o projeto.** Entre em https://console.firebase.google.com, clique em **Criar um projeto** e dê o nome `peleu-agenda`. O Google Analytics pode ficar desligado.
2. **Registrar o site.** Na página do projeto, clique no ícone **Web** (`</>`), dê o apelido `site` e copie o bloco `firebaseConfig` que aparecer.
3. **Ligar o banco.** Em **Firestore Database**, clique em **Criar banco de dados**, escolha `southamerica-east1` (São Paulo) e **modo de produção**.
4. **Criar o login da loja.** Em **Authentication**, ative **E-mail/senha**. Na aba **Usuários**, adicione o e-mail da loja com uma senha forte e copie o **UID**.
5. **Publicar as regras.** Abra `firestore.rules`, troque `COLE_AQUI_O_UID_DA_LOJA` pelo UID, cole tudo em **Firestore > Regras** e clique em **Publicar**. Se o texto `COLE_AQUI` ficar lá, o painel não carrega os pedidos.
6. **Liberar o endereço do site.** Em **Authentication > Configurações > Domínios autorizados**, adicione `galdinoheitor15-star.github.io`.
7. **Colar a configuração.** Em `js/config.js`, troque `firebase: null` pelo bloco do passo 2: `firebase: { apiKey: '...', projectId: '...', ... }`. Essa chave pode ficar pública: quem protege os dados são as regras do passo 5.
8. **Barrar robôs (recomendado antes de divulgar).** Crie uma chave **reCAPTCHA v3** em https://www.google.com/recaptcha/admin para o domínio `galdinoheitor15-star.github.io`. Em **App Check**, registre o app web com a chave secreta. Cole a chave de site em `appCheck`, no arquivo `js/config.js`. Publique, confira em **App Check > APIs** que os pedidos chegam verificados e só então clique em **Aplicar** no Firestore.
9. **Testar.** Marque um horário no celular e veja se ele aparece no painel do computador. Depois, em **Firestore > Regras > Playground de regras**, simule sem login uma leitura (`get`) em `/agendamentos/teste`: precisa dar **negado**.

## O que ajustar com a loja em `js/config.js`

- `vagas`: quantos carros atendem ao mesmo tempo (hoje: 2, estimativa).
- `servicos`: tempo de cada serviço em minutos de trabalho (hoje: estimativas). Um dia de semana tem 570. Serviço novo também entra na lista de `firestore.rules`.
- `horarios`, `fechado` e `entregaLongaAte`.

## Limites

- Dois clientes que reservem a última vaga no mesmo segundo podem entrar juntos. O painel avisa, e a loja confirma só um.
- Qualquer visitante pode criar pedidos. O App Check (passo 8) barra robôs, mas não impede uma pessoa de mandar pedidos falsos à mão. Nesse caso, a loja cancela pelo painel.
- As regras só aceitam horários entre 08:30 e 18:00. Se o expediente mudar, ajuste também o `firestore.rules`.
