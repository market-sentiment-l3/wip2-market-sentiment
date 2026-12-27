import { anmeldeAdresse } from '../lib/anmeldung.js';

import { Logo, Modus } from '../components/Bausteine.jsx';

export default function Login() {
  return (
    <div className="login">
      <div className="login-inner">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div className="row"><Logo /><strong>Market Sentiment</strong><Modus /></div>
          <h1>Wie ist die Stimmung am Markt?</h1>
          <p style={{ fontSize: 17, lineHeight: 1.6, color: 'var(--muted)' }}>
            Market Sentiment wertet öffentliche Finanznachrichten aus und fasst die Stimmung zu Aktien, ETFs und
            Indizes in einem verständlichen Score zusammen.
          </p>
        </div>
        <section className="card" style={{ maxWidth: 420, padding: 36, gap: 18 }}>
          <div className="card-head">
            <h2 style={{ fontSize: 22 }}>Anmelden</h2>
            <span className="tag">LF-01</span>
          </div>
          <p className="lbl" style={{ fontSize: 14, lineHeight: 1.5 }}>
            Melde dich mit deinem Microsoft-Konto an, zum Beispiel mit deinem THM-Konto.
          </p>
          <a href={anmeldeAdresse()} className="btn primary" style={{ textAlign: 'center', padding: 14 }}>
            Mit Microsoft anmelden
          </a>
          <p className="lbl">Die Anwendung zeigt nach der Anmeldung derzeit Beispieldaten.</p>
          <div className="notice">
            <b>Hinweis:</b> Keine Anlageempfehlung und keine Kursprognose. Die Anwendung dient nur der Information.
          </div>
        </section>
      </div>
    </div>
  );
}
