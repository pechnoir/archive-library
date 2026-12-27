import { useEffect, useMemo, useState } from 'react';
import { ArrowUpRight, Check, Copy, RefreshCw, Smartphone } from 'lucide-react';
import qrcode from 'qrcode-generator';
import { toast } from '../store';
import { SyncError, createProfile, joinProfile, leaveProfile, pairCode, pairLink, retry, useSync } from '../sync';
import { Sheet, go } from '../ui';

const TOKEN = 'https://github.com/settings/tokens/new?scopes=gist&description=Archive%20Library';
const WHY: Record<SyncError['kind'], string> = {
  auth: 'GitHub kennt diesen Schlüssel nicht. Kopier ihn noch mal ganz, er fängt mit ghp_ an.',
  rights: 'Diesem Schlüssel fehlt das Recht „gist“. Mach einen neuen über den Link oben.',
  gone: 'Das Profil gibt es nicht mehr. Leg am anderen Gerät ein neues an.',
  exists: 'In deinem GitHub-Konto liegt schon ein Profil.',
  code: 'Der Code ist unvollständig. Kopier ihn am anderen Gerät noch mal.',
  net: 'Keine Verbindung zu GitHub. Versuch es gleich noch mal.',
};
const why = (e: unknown) => WHY[e instanceof SyncError ? e.kind : 'net'];
const clock = (t: number) => { const s = Math.round((Date.now() - t) / 1000); return s < 60 ? 'gerade eben' : s < 3600 ? `vor ${Math.round(s / 60)} Min.` : new Date(t).toLocaleString('de-DE', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }); };

export function SyncBox() {
  const s = useSync();
  const [open, setOpen] = useState<'new' | 'join' | 'pair' | null>(null);
  const [, tick] = useState(0);
  useEffect(() => { const t = setInterval(() => tick((n) => n + 1), 20_000); return () => clearInterval(t); }, []);
  const text = { off: '', busy: 'Gleiche ab …', ok: `Abgeglichen ${s.last ? clock(s.last) : ''}`, offline: 'Gerade keine Verbindung. Änderungen gehen raus, sobald es wieder klappt.', auth: 'GitHub lehnt den Schlüssel ab, vermutlich ist er abgelaufen. Trenn das Gerät und richte den Abgleich neu ein.', gone: 'Das Profil wurde in deinem GitHub-Konto gelöscht. Trenn das Gerät und leg es neu an. Hier geht nichts verloren.', error: 'Der Abgleich hat nicht geklappt.' }[s.phase];
  return (
    <div className="panel sync">
      <h2>Ein Profil auf allen Geräten</h2>
      {s.phase === 'off' ? <>
        <p className="meta">Schrank, Geschmack, Größen, Fits und Gemerktes sind dann auf Handy und Desktop immer gleich. Die Daten liegen verschlüsselt in deinem GitHub-Konto.</p>
        <div className="wrap"><button className="btn" onClick={() => setOpen('new')}>Einrichten</button><button className="btn soft" onClick={() => setOpen('join')}>Ich habe schon einen Code</button></div>
      </> : <>
        <p role="status">{text}{s.waiting > 0 && ` ${s.waiting} ${s.waiting === 1 ? 'Teil wartet' : 'Teile warten'} noch auf Fotos.`}</p>
        <div className="wrap"><button className="btn" onClick={() => setOpen('pair')}><Smartphone size={18} /> Gerät verbinden</button>
          <button className="btn soft" disabled={s.phase === 'busy'} onClick={retry}><RefreshCw size={18} /> Jetzt abgleichen</button>
          <button className="btn soft" onClick={() => { leaveProfile(); toast('Dieses Gerät ist getrennt. Deine Sachen bleiben hier.'); }}>Trennen</button></div>
      </>}
      {open === 'new' && <Setup onClose={() => setOpen(null)} onDone={() => setOpen('pair')} onJoin={() => setOpen('join')} />}
      {open === 'join' && <Join onClose={() => setOpen(null)} />}
      {open === 'pair' && <PairSheet onClose={() => setOpen(null)} />}
    </div>
  );
}
function Setup({ onClose, onDone, onJoin }: { onClose: () => void; onDone: () => void; onJoin: () => void }) {
  const [token, setToken] = useState('');
  const [busy, setBusy] = useState(false);
  const [bad, setBad] = useState('');
  const [exists, setExists] = useState(false);
  const run = async (force = false) => {
    setBusy(true); setBad('');
    try { await createProfile(token.trim(), force); onDone(); } catch (e) { setExists(e instanceof SyncError && e.kind === 'exists'); setBad(why(e)); }
    setBusy(false);
  };
  return (
    <Sheet title="Abgleich einrichten" onClose={onClose} foot={<button className="btn" disabled={busy || token.trim().length < 20} onClick={() => run()}>{busy ? 'Richte ein …' : 'Profil anlegen'}</button>}>
      <p className="meta">Das machst du einmal, am besten auf dem Gerät, auf dem dein Schrank schon liegt.</p>
      <ol className="steps">
        <li><a href={TOKEN} target="_blank" rel="noopener noreferrer">GitHub-Seite öffnen <ArrowUpRight size={14} /></a>. Name und Häkchen bei „gist“ sind schon gesetzt.</li>
        <li>Bei „Expiration“ „No expiration“ wählen, sonst hört der Abgleich irgendwann auf.</li>
        <li>Ganz unten auf „Generate token“ tippen und den grünen Text kopieren.</li>
        <li>Hier einfügen.</li>
      </ol>
      <div className="fields single"><label>Schlüssel von GitHub<input id="token" type="password" autoComplete="off" value={token} onChange={(e) => setToken(e.target.value)} placeholder="ghp_…" /></label></div>
      {bad && <p className="status no" role="alert">{bad}</p>}
      {exists && <div className="wrap"><button className="btn soft" onClick={onJoin}>Mit Code verbinden</button><button className="btn soft" disabled={busy} onClick={() => run(true)}>Trotzdem neu anlegen</button></div>}
      <p className="meta">Der Schlüssel darf nur deine Gists lesen und schreiben, nicht deine Projekte. Gib ihn niemandem.</p>
    </Sheet>
  );
}
function Join({ onClose }: { onClose: () => void }) {
  const [code, setCode] = useState('');
  return (
    <Sheet title="Mit Code verbinden" onClose={onClose} foot={<JoinBtn code={code} onDone={onClose} />}>
      <p className="meta">Am anderen Gerät: „Ich“ → „Gerät verbinden“ → „Code kopieren“. Was hier schon liegt, kommt mit ins gemeinsame Profil. Bei Größen und Budget gilt das bestehende Profil.</p>
      <div className="fields single"><label>Code oder Link<input id="code" type="password" autoComplete="off" value={code} onChange={(e) => setCode(e.target.value)} /></label></div>
    </Sheet>
  );
}
function JoinBtn({ code, onDone }: { code: string; onDone: () => void }) {
  const [busy, setBusy] = useState(false);
  return <button className="btn" disabled={busy || !code.trim()} onClick={async () => {
    setBusy(true);
    try { await joinProfile(code); toast('Verbunden. Ab jetzt ist alles gleich.'); onDone(); } catch (e) { toast(why(e)); }
    setBusy(false);
  }}>{busy ? 'Hole dein Profil …' : 'Dieses Gerät verbinden'}</button>;
}
const copy = (text: string) => navigator.clipboard.writeText(text).then(() => toast('Code kopiert.'), () => toast('Kopieren hat nicht geklappt.'));
function PairSheet({ onClose }: { onClose: () => void }) {
  const svg = useMemo(() => { const q = qrcode(0, 'M'); q.addData(pairLink()); q.make(); return q.createSvgTag({ cellSize: 4, margin: 0, scalable: true }); }, []);
  return (
    <Sheet title="Gerät verbinden" onClose={onClose} foot={<button className="btn" onClick={onClose}><Check size={18} /> Fertig</button>}>
      <p>Scann den Code mit der Kamera vom anderen Gerät und tipp dort auf „Dieses Gerät verbinden“.</p>
      <div className="qr" role="img" aria-label="QR-Code zum Verbinden" dangerouslySetInnerHTML={{ __html: svg }} />
      <button className="btn soft" onClick={() => copy(pairCode())}><Copy size={18} /> Code kopieren</button>
      <p className="meta">Zeig diesen Code niemandem, er öffnet dein ganzes Profil.</p>
    </Sheet>
  );
}
/** Ziel des QR-Codes */
export function Pair({ code: first }: { code: string }) {
  const [code] = useState(first);
  // Der Code soll nicht im Verlauf stehen bleiben
  useEffect(() => { document.title = 'Gerät verbinden'; if (first) history.replaceState(null, '', '#/koppeln'); }, []);
  if (!code) return <section><h1>Gerät verbinden</h1><p className="meta">Öffne diese Seite über den QR-Code vom anderen Gerät.</p><button className="btn" onClick={() => go('/ich')}>Zu „Ich“</button></section>;
  return (
    <section className="pair">
      <h1>Gerät verbinden</h1>
      <p>Danach sind Schrank, Geschmack, Größen, Fits und Gemerktes hier und auf deinem anderen Gerät gleich.</p>
      <JoinBtn code={code} onDone={() => go('/schrank')} />
      <h3>Hast du die App auf dem Home-Bildschirm?</h3>
      <p className="meta">Auf dem iPhone hat sie einen eigenen Speicher. Kopier dann den Code, öffne die App vom Home-Bildschirm und füg ihn unter „Ich“ → „Ich habe schon einen Code“ ein.</p>
      <button className="btn soft" onClick={() => copy(code)}><Copy size={18} /> Code kopieren</button>
    </section>
  );
}
