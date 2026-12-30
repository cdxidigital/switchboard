'use client';
import { useState, useEffect } from 'react';
import { Copy, Check, Plus } from 'lucide-react';

type Invite = { id: number; label: string; expires: number; status: string };
type Data = { invites: Invite[]; code?: string; id?: number };
export default function Operators({
  token,
  request,
}: {
  token: string;
  request: (token: string, action: string, fields?: object) => Promise<Data>;
}) {
  const [items, setItems] = useState<Invite[]>([]);
  const [label, setLabel] = useState('');
  const [fresh, setFresh] = useState<{ id: number; link: string }>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    let stale = false;
    if (busy) return;
    async function refresh() {
      try {
        const data = await request(token, 'listOperatorInvites');
        if (!stale) setItems(data.invites);
      } catch (e) {
        if (!stale) setError((e as Error).message);
      }
    }
    refresh();
    const timer = setInterval(refresh, 10000);
    return () => {
      stale = true;
      clearInterval(timer);
    };
  }, [busy, request, token]);
  async function change(id?: number) {
    setBusy(true);
    setError('');
    try {
      const data = await request(
        token,
        id ? 'revokeOperatorInvite' : 'inviteOperator',
        id ? { id } : { label },
      );
      setItems(data.invites);
      if (data.code && data.id) {
        setFresh({
          id: data.id,
          link: location.origin + '/#operator=' + data.code,
        });
        setLabel('');
        setCopied(false);
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="operators">
      <p>
        Each link creates a separate board. Your messages stay on your board.
        Links expire in 24 hours and work once.
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          change();
        }}
      >
        <label>
          Invitation label
          <input
            required
            maxLength={60}
            value={label}
            placeholder="e.g. Alex · Design"
            onChange={(e) => setLabel(e.target.value)}
          />
        </label>
        <button className="primary" disabled={busy || !label.trim()}>
          <Plus size={16} />
          Create invitation
        </button>
      </form>
      {error && <p role="alert">{error}</p>}
      <h3>Operator invitations</h3>
      {!items.length && <p>No invitations yet.</p>}
      {items.map((item) => (
        <div className="invitation" key={item.id}>
          <div>
            <strong>{item.label}</strong>
            <small>
              {item.status}
              {item.status === 'Pending'
                ? ' · Expires ' + new Date(item.expires).toLocaleString()
                : ''}
            </small>
          </div>
          {item.status === 'Pending' && (
            <button disabled={busy} onClick={() => change(item.id)}>
              Revoke
            </button>
          )}
          {fresh?.id === item.id && item.status === 'Pending' && (
            <section>
              Copy and share privately before closing or creating another link.
              <input
                readOnly
                aria-label="Invitation link"
                value={fresh.link}
                onFocus={(e) => e.target.select()}
              />
              <button
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(fresh.link);
                    setCopied(true);
                  } catch {
                    setError('Select the link and copy it manually.');
                  }
                }}
              >
                {copied ? <Check size={16} /> : <Copy size={16} />}
                {copied ? 'Copied' : 'Copy link'}
              </button>
            </section>
          )}
        </div>
      ))}
    </div>
  );
}
