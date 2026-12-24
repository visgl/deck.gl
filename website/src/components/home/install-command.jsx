// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import React, {useEffect, useState} from 'react';
import styles from './install-command.module.css';

/** Installs deck.gl. */
const COMMAND = 'npm install deck.gl';

/** Shows the install command with a button that copies it. */
export default function InstallCommand() {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (copied) {
      const timer = setTimeout(() => setCopied(false), 2000);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [copied]);

  /** Copies the command and says so on the button. */
  function copyCommand() {
    // Without clipboard permission the command can still be selected by hand.
    navigator.clipboard?.writeText(COMMAND).then(
      () => setCopied(true),
      () => {}
    );
  }

  return (
    <div className={styles.install}>
      <code>{COMMAND}</code>
      <button type="button" onClick={copyCommand}>
        <span aria-live="polite">{copied ? 'Copied' : 'Copy'}</span>
      </button>
    </div>
  );
}
