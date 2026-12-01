# 5Play Sports Scout — Arquitetura de Produção & Segurança (Etapa 1)

## 1. Visão Geral da Topologia de Produção

A plataforma **5Play Sports Scout** adota uma arquitetura desacoplada orientada a conformidade **LGPD para menores de idade (Art. 14)** e **dados sensíveis de saúde (Art. 11)**, isolando o tráfego analítico de scout do acesso restrito a prontuários fisiológicos e clínicos:

1. **Frontend Web (React 19 + Vite + TypeScript + Tailwind CSS)**
   - Autenticação via **Firebase Auth Web SDK** (e-mail institucional, MFA opcional e troca de contexto Clube/Categoria).
   - Envia em toda chamada privada o header `Authorization: Bearer <Firebase_ID_Token>` e o contexto ativo `X-Club-Id` / `X-Category-Id`.
   - Nunca recebe ou persiste segredos de servidor nem URLs públicas permanentes de laudos médicos.

2. **API Backend (Node.js + Express + TypeScript)**
   - Camada stateless atrás de TLS/Reverse Proxy (`TRUST_PROXY=true`).
   - Middlewares em cadeia obrigatória:
     `RequestId -> Helmet/CORS -> RateLimit (Redis) -> VerifyFirebaseToken -> ResolveRBAC -> LGPDConsentGate -> Controller/Service -> AuditLogger`.
   - Queries parametrizadas no PostgreSQL via pool (`DB_POOL_MIN` / `DB_POOL_MAX`), sem concatenação dinâmica de SQL.

3. **Worker Assíncrono & Filas (Redis 7 + BullMQ)**
   - **Fila `imports:spreadsheets`**: processamento assíncrono de planilhas de Scout (`scout_partidas`), Crescimento/Maturação (`crescimento_biometria`) e Bioimpedância (`bioimpedancia`), registrando progresso em `import_batches` e falhas de linha em `import_row_errors`.
   - **Cache Analítico Versionado (`kpi:club:{clubId}:v{epoch}`)**: caches de agregações pesadas (ex.: `v_athlete_scout_summary`, mapas de calor/chutes) com invalidação imediata ao concluir importação ou editar partida.
   - **Rate Limiting Distribuído & Token Revocation Cache**: proteção contra brute-force e bloqueio imediato de tokens revogados.

4. **Banco Relacional Primário (PostgreSQL 16)**
   - Persistência transacional ACID, integridade referencial rigorosa, colunas calculadas (`escanometria_diff_cm`, `bone_age_avg_years`, `title_count`), triggers de `updated_at` e tabela `audit_logs` protegida contra `UPDATE`/`DELETE` por trigger.

5. **Firebase Authentication & Armazenamento Privado (GCS/S3)**
   - O Firebase Auth atua exclusivamente como provedor de identidade (IdP).
   - Documentos de atletas menores (RG, CPF, Certidão, Laudos de Idade Óssea/Escanometria, ECG e Termos LGPD) ficam em bucket **100% privado**, acessíveis apenas por **Signed URLs efêmeras (TTL 120s)** geradas após validação de RBAC + log em `audit_logs`.

---

## 2. Fluxo de Autenticação com Firebase ID Token e Validação no Backend

```text
[Cliente Web]                [Firebase Auth]                 [API Backend]                  [PostgreSQL / Redis]
     |                              |                              |                                  |
     |-- 1. signInWithEmailAndPass->|                              |                                  |
     |<-- 2. Firebase ID Token -----|                              |                                  |
     |                              |                              |                                  |
     |-- 3. GET /api/v1/athletes + Bearer <ID_Token> + X-Club-Id ->|                                  |
     |                              |                              |-- 4. verifyIdToken(token, true)->| (Firebase Admin +
     |                              |                              |    (checa assinatura, exp, aud   |  cache revogação Redis)
     |                              |                              |     e revogação de sessão)       |
     |                              |                              |-- 5. SELECT user + memberships ->|
     |                              |                              |    WHERE firebase_uid = $1       |
     |                              |                              |    AND club_id = $2              |
     |                              |                              |<-- 6. Perfil RBAC ativo ---------|
     |                              |                              |-- 7. Checa LGPD Consent (se      |
     |                              |                              |    menor / dado clínico) -------->|
     |                              |                              |-- 8. Grava audit_logs (se saúde) |
     |<-- 9. JSON filtrado por RBAC -------------------------------|                                  |
```

### Regras Críticas de Validação no Backend
- **`checkRevoked = true`**: `admin.auth().verifyIdToken(idToken, true)` garante que sessões encerradas (logout forçado / perda de acesso) falhem imediatamente mesmo antes da expiração padrão de 1h do JWT.
- **Vínculo Obrigatório com `users.firebase_uid`**: um token válido do Firebase **não** concede acesso por si só. O usuário precisa existir em `public.users` (`is_active = TRUE`) e possuir vínculo ativo em `public.user_club_memberships` para o `club_id` requisitado.
- **Zero Confiança em Claims Não-Auditadas**: a autorização efetiva consulta o banco (`user_club_memberships`) ou claims sincronizadas via backend com cache curto no Redis, impedindo escalação de privilégio se um usuário for desligado de um clube.

---

## 3. Matriz de Controle de Acesso (RBAC por Perfil)

| Módulo / Tabela | `coordenador_tecnico` | `diretor` | `scout_analista` | `medico_fisiologia` | `responsavel_legal` |
|---|---|---|---|---|---|
| Cadastro básico atleta (`athletes`) | Leitura / Escrita | Leitura / Escrita | Leitura | Leitura | Leitura (próprio filho) |
| Documentos & Responsáveis (`athlete_guardians`, `athlete_documents`) | Leitura / Escrita | Leitura / Escrita | Sem acesso a CPF/Docs | Somente atestado/laudos | Leitura / Upload próprio |
| Termos LGPD (`athlete_lgpd_consents`) | Leitura / Registro | Leitura / Auditoria | Somente status (`ativo`/`pendente`) | Somente status | Assinatura / Revogação |
| Carreira & Troféus | Leitura / Escrita | Leitura / Escrita | Leitura / Escrita | Leitura | Leitura |
| Partidas, Scout & Chutes (`matches_scout`, `match_finishing_events`) | Leitura / Escrita | Leitura | Leitura / Escrita / Importação | Leitura resumida | Leitura resumida |
| Crescimento, Escanometria & Idade Óssea (`growth_assessments`) | Leitura resumida / Pendências | Leitura resumida | Somente leitura não-clínica | Leitura / Escrita / Importação | Leitura (próprio filho) |
| Bioimpedância Geral & Segmentar | Sem acesso detalhado* | Sem acesso detalhado* | Bloqueado | Leitura / Escrita / Importação | Leitura (próprio filho) |
| Anamnese & Lesões (`athlete_anamnesis`, `athlete_injuries`) | Somente `aptitude_status` | Somente `aptitude_status` | Bloqueado | Leitura / Escrita completa | Leitura (próprio filho) |
| Auditoria (`audit_logs`) & Lotes (`import_batches`) | Lotes do clube | Leitura de auditoria + lotes | Próprias importações | Próprias importações + log clínico | Histórico de consentimento |

*\*Nota de Governança: Coordenadores e Diretores visualizam o indicador operacional de prontidão (`apto`, `restricao_parcial`, `reabilitacao`) e pendências cadastrais sem exposição desnecessária de queixas clínicas ou histórico familiar detalhado.*

---

## 4. Segurança e Conformidade LGPD (Menores de Base & Dados de Saúde)

1. **Proteção Especial de Crianças e Adolescentes (LGPD Art. 14)**
   - Todo atleta menor de 18 anos exige vínculo em `athlete_guardians` e registro ativo em `athlete_lgpd_consents` antes da coleta/exibição completa de biometria, anamnese ou mídia.
   - Escopos granulares (`scope_sport_analytics`, `scope_biometrics_growth`, `scope_medical_anamnesis`, `scope_media_photo`) permitem revogação parcial sem destruir integridade histórica federativa.
2. **Isolamento de Dados Sensíveis de Saúde (LGPD Art. 11)**
   - `athlete_anamnesis`, `athlete_injuries`, `bioimpedance_assessments`, `bioimpedance_segmental` e laudos clínicos só são acessíveis a usuários com papel `medico_fisiologia` (ou `responsavel_legal` do próprio atleta).
   - Toda leitura de prontuário clínico ou emissão de Signed URL dispara registro síncrono na tabela imutável `audit_logs` (`sensitive_health_access = TRUE`).
3. **Minimização e Criptografia de PII**
   - CPF do responsável legal não é armazenado em texto claro: utiliza `cpf_encrypted` (cifrado via envelope KMS/AES-256-GCM na aplicação) e `cpf_hmac_hash` para deduplicação determinística sem expor o número.
4. **Retenção e Imutabilidade de Auditoria**
   - `audit_logs` possui trigger `BEFORE UPDATE OR DELETE` impedindo alteração ou exclusão em nível de banco de dados, preservando rastreabilidade por `AUDIT_LOG_RETENTION_DAYS`.
5. **Tratamento de Dados Parciais de Planilhas**
   - `growth_assessments` aceita `assessed_at IS NULL`, `weight_kg IS NULL`, `tanner_stage IS NULL` e `responsible_professional IS NULL`, alimentando diretamente a view `v_athlete_growth_governance` para zerar pendências sem exigir preenchimento artificial de datas ou pesos inexistentes.
   - `matches_scout` distingue registros reais unitários (`is_aggregated = FALSE`), registros consolidados de planilha (`is_aggregated = TRUE`, `aggregated_match_count >= 2`) e jogos por `W.O.` (`is_wo = TRUE`, excluídos do denominador de aproveitamento em `v_athlete_scout_summary`).
