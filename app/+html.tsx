import type { PropsWithChildren } from "react";
import { ScrollViewStyleReset } from "expo-router/html";

/**
 * Garante que o shell web use a viewport dinâmica (100dvh).
 * Com `height: 100%` / `100vh` o menu inferior costuma ficar cortado
 * no Chrome (device mode e mobile real).
 */
export default function Root({ children }: PropsWithChildren) {
  return (
    <html lang="pt-BR">
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, maximum-scale=1, viewport-fit=cover"
        />
        <ScrollViewStyleReset />
        <style
          dangerouslySetInnerHTML={{
            __html: `
              html, body, #root {
                width: 100%;
                height: 100%;
                height: 100dvh;
                max-height: 100dvh;
                margin: 0;
                padding: 0;
                overflow: hidden;
              }
              #root {
                display: flex;
                flex-direction: column;
              }
              /* RN Web corta glifos com overflow:hidden no Text — liberamos labels. */
              [data-label="safe"] {
                overflow: visible !important;
              }
            `,
          }}
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
