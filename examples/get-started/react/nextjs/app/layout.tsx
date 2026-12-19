// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import type {ReactNode} from 'react';
import '@deck.gl/widgets/stylesheet.css';
import './globals.css';

export const metadata = {title: 'deck.gl Example'};

export default function RootLayout({children}: {children: ReactNode}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
