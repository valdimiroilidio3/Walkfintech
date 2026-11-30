# WALK Fintech — Identity & Onboarding 2.0 (OTP, KYC, Armazenamento Privado & Webhooks)

Este documento descreve a arquitetura técnica, migrations reversíveis, variáveis de ambiente e dependências externas necessárias para ativar integralmente a verificação de e-mail por OTP e o KYC real na WALK Fintech.

---

## 1. Migrations de Base de Dados e Estratégia de Reversão

Todas as alterações de esquema em `src/lib/db/schema.ts` são **100% aditivas e não-destrutivas** (preservam integralmente `users`, `sessions`, `accounts`, `transactions`, `ledger_entries` e `oauth_identities`):

1. `email_otp_codes`: códigos OTP de 6 dígitos guardados apenas como hash `HMAC-SHA256` com salt individual, expiração de 10 minutos, contador de tentativas (máx. 5) e invalidação atómica.
2. `kyc_profiles`: máquina de estados separada (`onboarding_stage` e `kyc_status`), dados pessoais minimizados, requisitos dinâmicos (`requires_selfie`, `requires_proof_of_address`), motivos de correção seguros e data de retenção (`retention_until`).
3. `kyc_documents`: metadados de documentos privados (`identity_document`, `proof_of_address`, `selfie`), `sha256_hex`, `mime_type` verificado por magic bytes, `status`, `retention_until` e soft-delete (`deleted_at`).
4. `kyc_webhook_events`: registo único de `event_id` para impedir replay de webhooks KYC.

### Estratégia de Reversão (Rollback)
Caso seja necessário reverter o esquema sem afetar utilizadores, contas ou ledger:
```sql
DROP TABLE IF EXISTS kyc_webhook_events;
DROP TABLE IF EXISTS kyc_documents;
DROP TABLE IF EXISTS kyc_profiles;
DROP TABLE IF EXISTS email_otp_codes;
```
E remover os ficheiros encriptados em `WALK_KYC_STORAGE_DIR` (por defeito `.data/private-kyc/` ou `/tmp/walk-private-kyc/`).

---

## 2. Verificação de E-mail por OTP de 6 Dígitos

| Endpoint | Método | Função | Proteções |
| --- | --- | --- | --- |
| `/api/auth/verify-email/otp` | `GET` | Estado atual de verificação e cooldown (nunca expõe o código) | Auth (`walk_session`) |
| `/api/auth/verify-email/otp` | `POST` | Valida código de 6 dígitos no servidor (`timingSafeEqual`) | Auth + CSRF + Rate limit IP/conta + máx. 5 tentativas + uso único |
| `/api/auth/verify-email/otp/send` | `POST` | Emite novo OTP (10 min), invalida anteriores e envia via Resend | Auth + CSRF + Cooldown 60s + máx. 5 envios / 15 min |
| `/api/auth/verify-email/otp` | `PATCH` | Corrige endereço de e-mail **antes** da confirmação e reemite OTP | Auth + CSRF + anti-enumeração + bloqueado se já verificado |

- **Dependência externa para envio real:** `RESEND_API_KEY` + `RESEND_FROM_EMAIL` (ver `docs/AUTH_SETUP.md`).
- **Logs:** nenhum código OTP em texto simples é alguma vez escrito em logs ou eventos de auditoria.

---

## 3. Fluxo KYC, Armazenamento Privado e Conformidade RGPD

### Armazenamento Privado de Ficheiros
- **Validação server-side por assinatura binária (magic bytes):** apenas JPEG (`FF D8 FF`), PNG (`89 50 4E 47`), WebP (`RIFF....WEBP`) e PDF (`%PDF-`, bloqueando ações `/JavaScript`, `/JS`, `/Launch`). Executáveis (`MZ`, `ELF`), arquivos (`PK`), HTML e SVG são bloqueados.
- **Limite de tamanho:** máximo **8 MB** (`KYC_MAX_FILE_BYTES`).
- **Cifragem em repouso:** todos os ficheiros são cifrados com `AES-256-GCM` antes de gravar fora de `public/` (`WALK_KYC_STORAGE_DIR`).
- **Nota de Produção (Vercel / Serverless):** o sistema de ficheiros `/tmp` da Vercel é efémero entre execuções serverless. Em produção real com KYC ativo, substituir a camada de escrita em `src/lib/security/file-inspector.ts` por um bucket privado com KMS/SSE-C (ex. AWS S3 privado, Cloudflare R2 privado ou Supabase Storage privado com signed URLs temporários) e políticas de retenção/eliminação automática.

### Minimização Biométrica (RGPD Art. 9.º)
- `WALK_KYC_BIOMETRICS_ENABLED` é **`false` por defeito**.
- A etapa de selfie/verificação facial só é ativada quando:
  1. Um fornecedor KYC externo com acordo de tratamento de dados (DPA) está configurado (`WALK_KYC_PROVIDER`, `WALK_KYC_API_KEY`, `WALK_KYC_API_BASE_URL`); e
  2. `WALK_KYC_BIOMETRICS_ENABLED=true` é definido explicitamente após validação jurídica.
- A aplicação **nunca** executa comparação facial local nem afirma correspondência entre selfie e documento sem confirmação do fornecedor autorizado.

---

## 4. Integração de Fornecedor KYC e Webhooks Assinados

### Endpoints KYC
- `GET /api/kyc/status`: devolve estado completo (`onboardingStage`, `kycStatus`, documentos sem bytes, requisitos dinâmicos do país e `recommendedStep`).
- `PUT /api/kyc/personal-info`: valida e guarda informações pessoais (idade >= 18 anos, formato de código postal por país); nunca permite alterar `kycStatus` para `verified`.
- `POST /api/kyc/documents`: upload `multipart/form-data` com validação real e cifragem privada.
- `GET /api/kyc/documents/[id]` & `DELETE /api/kyc/documents/[id]`: estritamente restritos ao titular (`403 Forbidden` para outros utilizadores).
- `POST /api/kyc/submit`: submissão idempotente (`Idempotency-Key` persistido em `idempotency_keys`) com timeout de 10s para o fornecedor externo.
- `POST /api/kyc/webhook`: única origem autorizada a transitar `kyc_status` para `verified`, `requires_correction` ou `rejected`.

### Contrato do Webhook (`POST /api/kyc/webhook`)
Cabeçalhos obrigatórios:
- `x-walk-kyc-timestamp`: timestamp Unix em segundos (janela máxima de 5 minutos)
- `x-walk-kyc-signature`: `v1=<hex(HMAC-SHA256(secret, timestamp + "." + rawBody))>`

Payload JSON:
```json
{
  "eventId": "evt_kyc_0192837465",
  "provider": "sumsub",
  "userId": "usr_1234567890abcdef",
  "providerCaseId": "case_abc123",
  "decision": "verified | requires_correction | rejected | pending_review",
  "correctionReason": "Opcional — instrução segura ao utilizador",
  "correctionFields": ["identity_document", "proof_of_address"],
  "requireProofOfAddress": false
}
```
Eventos duplicados com o mesmo `eventId` recebem `409 Conflict` e são ignorados de forma segura (anti-replay).
