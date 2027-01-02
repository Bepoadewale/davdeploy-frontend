import { useState } from 'react';
import { ActionButton } from '../components/Progress';
import type { useAuth } from '../auth/AuthContext';

type Api = ReturnType<typeof useAuth>['api'];

interface Migration {
  connection_id: string;
  stack_name: string;
  filename: string;
  script: string;
}

/**
 * Moves an earlier three-stack connection into one stack. The script holds the
 * connection's ExternalId, so it is downloaded as a file and never shown on the page.
 */
export function OneStackMigration({
  connectionId,
  accountId,
  api,
  onDone,
}: {
  connectionId: string;
  accountId?: string | null;
  api: Api;
  onDone: () => void;
}) {
  const [stack, setStack] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function download() {
    setBusy(true);
    setError('');
    try {
      const migration = await api.request<Migration>(
        `/api/v1/cloud-connections/${encodeURIComponent(connectionId)}/one-stack-migration`,
        { method: 'POST', retrySafe: false },
      );
      const url = URL.createObjectURL(new Blob([migration.script], { type: 'text/x-shellscript' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = migration.filename;
      link.click();
      URL.revokeObjectURL(url);
      setStack(migration.stack_name);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'The script could not be created.');
    } finally {
      setBusy(false);
    }
  }

  async function complete() {
    setBusy(true);
    setError('');
    try {
      await api.request(
        `/api/v1/cloud-connections/${encodeURIComponent(connectionId)}/one-stack-migration/complete`,
        { method: 'POST', retrySafe: false },
      );
      onDone();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'The move could not be recorded.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="one-stack-migration">
      {stack ? (
        <>
          <p>
            Open AWS CloudShell in account {accountId ?? 'of this connection'}, upload the
            downloaded file, and run <code>bash</code> on it. It moves your three DavDeploy stacks
            into <strong>{stack}</strong> without replacing a role, then delete the file: it holds
            this connection&rsquo;s ExternalId.
          </p>
          <ActionButton
            className="button button-primary"
            type="button"
            busy={busy}
            onClick={() => void complete()}
          >
            I ran it
          </ActionButton>
        </>
      ) : (
        <>
          <small className="muted">
            This connection uses three stacks. Move it into one, so every update is one stack.
          </small>
          <ActionButton
            className="button button-secondary"
            type="button"
            busy={busy}
            onClick={() => void download()}
          >
            Move to one stack
          </ActionButton>
        </>
      )}
      {error ? (
        <div className="notice notice-error" role="alert">
          {error}
        </div>
      ) : null}
    </div>
  );
}
