# WALK Fintech — Guia de Configuração de Autenticação Real

A WALK suporta três métodos de autenticação integrados no mesmo sistema de sessão (`walk_session` HttpOnly assinado no servidor):

1. **E-mail e Palavra-passe** (`scrypt` + verificação de e-mail + recuperação de palavra-passe)
2. **Google OAuth 2.0 / OpenID Connect** (Authorization Code + PKCE `S256` + `state` + `nonce` + verificação criptográfica RS256 via JWKS)
3. **Sign in with Apple** (OIDC Web `response_mode=form_post` + `client_secret` JWT ES256 dinâmico + `state` + `nonce` + verificação JWKS + suporte a Private Relay e captura de nome na 1.ª autorização)

> **Regra de honestidade e segurança:** Os botões de Google e Apple só ficam ativos na interface quando as respetivas variáveis de ambiente reais estão configuradas no servidor. Nenhuma conta externa é associada automaticamente a uma conta WALK existente apenas por coincidência de e-mail — o utilizador tem de confirmar a palavra-passe da conta existente.

---

## 1. Variáveis de Ambiente Necessárias

| Variável | Obrigatória para | Local (`.env.local`) | Vercel (Production / Preview) |
| --- | --- | --- | --- |
| `WALK_SESSION_SECRET` | Sessões & cookies cifrados OAuth | Segredo aleatório >= 32 bytes | Encrypted Secret (já configurada) |
| `WALK_MODE` | Controlo de modo (`demo` / `production`) | `demo` | `demo` ou `production` |
| `NEXT_PUBLIC_APP_URL` | URL base pública | `http://localhost:3000` | `https://walkfintech.vercel.app` |
| `WALK_APP_URL` | Origem canónica OAuth no servidor | `http://localhost:3000` | `https://walkfintech.vercel.app` |
| `GOOGLE_CLIENT_ID` | Google OAuth | Web Client ID | Encrypted Env Var |
| `GOOGLE_CLIENT_SECRET` | Google OAuth (server-only) | Web Client Secret | Encrypted Secret |
| `APPLE_CLIENT_ID` | Sign in with Apple (Services ID) | ex. `com.walkfintech.web` | Encrypted Env Var |
| `APPLE_TEAM_ID` | Sign in with Apple (Team ID 10 chars) | Apple Team ID | Encrypted Env Var |
| `APPLE_KEY_ID` | Sign in with Apple (Key ID 10 chars) | Key ID da chave `.p8` | Encrypted Env Var |
| `APPLE_PRIVATE_KEY` | Sign in with Apple (chave `.p8` PEM) | Conteúdo PEM com `\n` | Encrypted Secret (Server-only) |
| `RESEND_API_KEY` | Envio real de e-mails transacionais (Resend SDK) | Opcional | Encrypted Secret |
| `RESEND_FROM_EMAIL` | Remetente de domínio verificado na Resend | Opcional | Plain / Env Var |

Gerar um novo `WALK_SESSION_SECRET`:
```bash
openssl rand -base64 48
```

---

## 2. Configuração Externa — Google Cloud Console

1. Acede a **Google Cloud Console → APIs & Services → OAuth consent screen**:
   - Tipo: **External** (ou Internal para Google Workspace).
   - Nome da aplicação: `WALK Fintech`
   - Domínios autorizados: `walkfintech.vercel.app` (e o domínio próprio quando aplicável).
   - Scopes necessários: `openid`, `email`, `profile`.
2. Acede a **APIs & Services → Credentials → Create Credentials → OAuth client ID**:
   - Application type: **Web application**.
   - **Authorized JavaScript origins**:
     - `http://localhost:3000`
     - `https://walkfintech.vercel.app`
   - **Authorized redirect URIs** (obrigatório corresponder exatamente):
     - `http://localhost:3000/api/auth/oauth/google/callback`
     - `https://walkfintech.vercel.app/api/auth/oauth/google/callback`
3. Copia o **Client ID** e **Client Secret** para `GOOGLE_CLIENT_ID` e `GOOGLE_CLIENT_SECRET` na Vercel (Production e Preview) e no teu `.env.local`.
4. **Atenção em Vercel Previews:** cada URL de preview tem um subdomínio único — para testar OAuth em previews, define `WALK_APP_URL` para um domínio estável registado ou regista o callback de staging no Google Cloud Console.

---

## 3. Configuração Externa — Apple Developer Portal (Sign in with Apple)

A Apple exige HTTPS real e domínio verificado (não aceita `http://localhost`).

1. **App ID (Identificador Primário):**
   - Acede a **Certificates, Identifiers & Profiles → Identifiers → + → App IDs**.
   - Bundle ID: ex. `com.walkfintech.app`.
   - Ativa a capability **Sign in with Apple** (Primary App ID).
2. **Services ID (Identificador Web = `APPLE_CLIENT_ID`):**
   - Acede a **Identifiers → + → Services IDs**.
   - Identifier: ex. `com.walkfintech.web` (este valor é `APPLE_CLIENT_ID`).
   - Ativa **Sign in with Apple** e clica em **Configure**:
     - **Primary App ID:** seleciona o App ID criado no passo 1.
     - **Domains and Subdomains:** `walkfintech.vercel.app` (e o teu domínio próprio).
     - **Return URLs:** `https://walkfintech.vercel.app/api/auth/oauth/apple/callback`.
   - Descarrega o ficheiro de verificação de domínio da Apple se exigido e serve-o em `/.well-known/apple-developer-domain-association.txt`.
3. **Chave Privada (`.p8`) e Key ID (`APPLE_KEY_ID`):**
   - Acede a **Keys → +**:
     - Nome: `WALK Sign in with Apple Key`.
     - Marca **Sign in with Apple → Configure** e associa ao Primary App ID.
   - Cria e descarrega o ficheiro `AuthKey_<KEY_ID>.p8` (**só pode ser descarregado uma vez!**).
   - Anota o **Key ID** (10 caracteres) -> `APPLE_KEY_ID`.
   - Anota o **Team ID** (no canto superior direito do portal Apple Developer, 10 caracteres) -> `APPLE_TEAM_ID`.
4. **Formatar `APPLE_PRIVATE_KEY` para a Vercel:**
   ```bash
   awk 'NF {sub(/\r/, ""); printf "%s\\n",$0;}' AuthKey_XXXXXXXXXX.p8
   ```
   Cola o resultado em `APPLE_PRIVATE_KEY` como **Encrypted Secret** na Vercel. O servidor converte automaticamente `\n` literais em quebras de linha PEM e gera um `client_secret` JWT `ES256` efémero (5 minutos) em cada troca de código.
5. **Rotação segura de chaves Apple:**
   - Cria uma nova chave `.p8` no Apple Developer Portal antes de revogar a anterior.
   - Atualiza `APPLE_KEY_ID` e `APPLE_PRIVATE_KEY` na Vercel e faz redeploy.
   - Só depois de confirmar um login Apple bem-sucedido, revoga a chave antiga no portal.
6. **Emails Privados Apple (`Hide My Email`):**
   - Para enviar e-mails transacionais a utilizadores que escolham `@privaterelay.appleid.com`, regista o teu domínio/endereço remetente (`RESEND_FROM_EMAIL`) em **Certificates, Identifiers & Profiles → Services → Sign in with Apple for Email Communication** (com SPF/DKIM válidos).

---

## 4. E-mail Transacional (Resend SDK — Verificação, Boas-vindas, Recuperação & Alertas)

1. Cria conta em [Resend](https://resend.com) e verifica o teu domínio remetente (registos DNS SPF + DKIM + DMARC).
2. Gera uma API key com permissão de envio -> `RESEND_API_KEY` (server-only, nunca exposta ao cliente).
3. Define `RESEND_FROM_EMAIL="WALK Fintech <no-reply@teudominio.com>"` (o servidor aceita também `EMAIL_FROM` apenas por retrocompatibilidade).
4. Define `NEXT_PUBLIC_APP_URL="https://walkfintech.vercel.app"` (obrigatório HTTPS autorizado em produção).
5. Quando `RESEND_API_KEY` e `RESEND_FROM_EMAIL` estão configurados, a WALK utiliza o SDK oficial `resend` (`src/lib/email/resend.ts`) com templates responsivos em `src/lib/email/templates.ts` para enviar automaticamente:
   - Confirmação de e-mail (link de uso único válido 24h + código OTP de 6 dígitos válido 10 min) no registo e nos fluxos de reenvio (`/api/auth/verify-email/resend`, `/api/auth/verify-email/otp/send`).
   - Boas-vindas à WALK após verificação confirmada do endereço de e-mail.
   - Recuperação de palavra-passe com link de uso único (30 min) via `/api/auth/forgot-password`.
   - Notificação de segurança após alteração/redefinição de palavra-passe (`/api/auth/reset-password` e `/api/auth/change-password`).
6. Em produção, em qualquer Preview público da Vercel ou quando a Resend está configurada, a WALK **nunca** devolve `devVerificationToken`, `devOtpCode` ou `devResetToken` ao browser nem regista tokens em logs.
