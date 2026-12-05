import { ScrollViewStyleReset } from 'expo-router/html';
import type { ReactNode } from 'react';

const BASE = '/g-chat-app/app';

export default function Root({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, shrink-to-fit=no, viewport-fit=cover"
        />
        <title>G-Chat</title>
        <meta
          name="description"
          content="WhatsApp-style messaging with end-to-end encryption. Use G-Chat in the browser or add it to your iPhone Home Screen."
        />
        <meta name="theme-color" content="#075E54" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <meta name="apple-mobile-web-app-title" content="G-Chat" />
        <meta name="application-name" content="G-Chat" />
        <link rel="manifest" href={`${BASE}/manifest.webmanifest`} />
        <link rel="icon" href={`${BASE}/favicon.png`} />
        <link rel="apple-touch-icon" href={`${BASE}/apple-touch-icon.png`} />
        <link rel="apple-touch-icon" sizes="180x180" href={`${BASE}/apple-touch-icon.png`} />
        <link rel="apple-touch-icon" sizes="167x167" href={`${BASE}/apple-touch-icon-167.png`} />
        <ScrollViewStyleReset />
        <style
          dangerouslySetInnerHTML={{
            __html:
              'html, body, #root { height: 100%; background: #0E161B; } body { margin: 0; }',
          }}
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
