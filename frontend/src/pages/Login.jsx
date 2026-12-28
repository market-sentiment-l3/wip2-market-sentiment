import { Logo, Modus } from '../components/Marke.jsx';
import { anmeldeAdresse } from '../lib/anmeldung.js';

export default function Login() {
  return (
    <div className="login">
      <div className="login-inner">
        <div className="login-text">
          <div className="row"><Logo /><strong>Market Sentiment</strong><Modus /></div>
          <h1>Wie ist die Stimmung am Markt?</h1>
          <p>
            Market Sentiment wertet öffentliche Finanznachrichten aus und fasst die Stimmung zu Aktien, ETFs und
            Indizes in einem verständlichen Score zusammen.
          </p>
        </div>
        <section className="card">
          <h2>Anmelden</h2>
          <p className="lbl">
            Melde dich mit deinem Microsoft-Konto an, zum Beispiel mit deinem THM-Konto.
          </p>
          <a href={anmeldeAdresse()} className="btn primary">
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
