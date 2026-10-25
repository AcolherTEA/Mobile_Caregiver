# Acolher TEA — Mobile Caregiver (Expo)

App do **cuidador** em Expo Router + React Native, conectado ao `Backend_Server` com dados reais (`X-Client-Id: mobile-caregiver`).

O **painel do médico** fica no site Vite [`Frontend_APP`](../Frontend_APP) (`web-physician`), não neste app.

## Stack

- Expo ~57, Expo Router, React Query, Zustand + SecureStore
- Tema roxo alinhado ao `Frontend_APP` (`src/theme.ts`, logo, action-cards)
- Client HTTP em `src/api/*` (contrato em `docs/openapi/openapi.yaml`)

## Pré-requisitos

- Node 20+, Expo Go (ou emulador)
- API: Postgres + Redis + `Backend_Server` em `http://IP:8080`

## Configuração

```bash
cp .env.example .env
npm install --legacy-peer-deps
```

| Variável | Exemplo |
|----------|---------|
| `EXPO_PUBLIC_API_URL` | Emulador Android `http://10.0.2.2:8080` · celular `http://192.168.x.x:8080` · web `http://localhost:8080` |

## Rodar

```bash
# terminal 1 — API
cd ../Backend_Server && docker compose up -d postgres redis && ./mvnw spring-boot:run

# terminal 2 — Expo
npx expo start
```

Para ver no **navegador** (não abra só `localhost:8081` — isso é o manifesto JSON do Metro):

```bash
npx expo start --web
```

Ou, com o Expo já rodando, pressione `w` no terminal. A UI web abre em outra URL (o Expo imprime o link). No celular use o Expo Go + QR.

Fluxo: welcome → cadastro/login (LGPD + Google) → crianças (API; completar perfil pós-convite) → o que acompanhar → início / diário (continuity + adhoc) / medicações / preferências + push.

Convite por e-mail: deep link `acolhertea://signup?inviteToken=...` ou abra signup com `?inviteToken=` no Expo Linking.

### Google OAuth

Usa as **mesmas credenciais** do Backend / Auth Lab (`GOOGLE_OAUTH_CLIENT_ID` + `CLIENT_SECRET` no `Backend_Server/.env`, defaults do `application.yml`).

| Plataforma | `platform` | Redirect após callback |
|------------|------------|------------------------|
| Expo Go / nativo | `mobile` | `acolhertea://google-callback` |
| Expo Web | `web` | `http://localhost:8081/google-callback` (`GOOGLE_OAUTH_REDIRECT_URI`) |

Mesmo `CLIENT_ID` / `CLIENT_SECRET` do Auth Lab. Para voltar o Auth Lab, aponte `GOOGLE_OAUTH_REDIRECT_URI` de novo para `http://localhost:3000/login/google-callback` e reinicie a API.

**Importante:** Google só entra em conta **já cadastrada com CPF** (mesmo e-mail). Se aparecer `ACCOUNT_NOT_REGISTERED`, use “Criar conta” antes.

## Gaps de integração

Ver [INTEGRATION_GAPS.md](./INTEGRATION_GAPS.md).

## Expo Go e versão do SDK

Este app usa **Expo SDK 57**. O projeto Adoo em `projetos_share/.../app_novo/app` usa **SDK 54**.

O **Expo Go do celular só abre projetos do mesmo SDK** da versão do app instalada. Se o Adoo abre e este não:

1. Atualize o Expo Go na loja (precisa suportar SDK 57), **ou**
2. Use o modo web: `npx expo start --web` (pressione `w`).

Não abra `http://localhost:8081` direto no Chrome — isso é o manifesto JSON do Metro, não a UI.
