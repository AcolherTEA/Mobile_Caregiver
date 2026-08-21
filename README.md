# Acolher TEA — Mobile Caregiver

App mobile em **Expo (managed) + TypeScript**, consumindo a mesma API do `Backend_Server`.

## Pré-requisitos

- Node.js 20+
- npm
- Expo Go no celular **ou** emulador Android/iOS
- Docker (opcional; Metro em container)

## Configuração

```bash
cp .env.example .env
cp .env.local.example .env.local
npm install
```

| Arquivo | Variável | Descrição |
|---------|----------|-----------|
| `.env` | `EXPO_PUBLIC_API_URL` | URL da API acessível pelo dispositivo |
| `.env.local` | `REACT_NATIVE_PACKAGER_HOSTNAME` | Host do Metro (variável pessoal; Expo exige `*.local`) |

Dicas de URL da API:

- Emulador Android: `http://10.0.2.2:8080`
- Dispositivo físico: IP da máquina na LAN, ex. `http://192.168.0.10:8080`
- Web / simulador iOS local: `http://localhost:8080`

## Desenvolvimento (recomendado no host)

```bash
npx expo start
```

Metro: porta `8081`.

## Docker

```bash
docker compose up --build
```

Útil para padronizar o ambiente; no dia a dia, `npx expo start` no host costuma ser mais prático para conectar o Expo Go.

## Estrutura

```
App.tsx
src/lib/api.ts    # cliente HTTP da API compartilhada
assets/
```
