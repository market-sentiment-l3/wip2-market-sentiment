import { Link } from 'react-router-dom';
import { Karte } from '../components/Bausteine.jsx';

export default function NichtGefunden() {
  return (
    <>
      <h1>Seite nicht gefunden</h1>
      <Karte>
        <p>Unter dieser Adresse gibt es keine Seite. Vielleicht enthält der Link einen Tippfehler.</p>
        <Link to="/">Zum Dashboard</Link>
      </Karte>
    </>
  );
}
