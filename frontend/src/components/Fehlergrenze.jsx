import { Component } from 'react';

// Fängt Fehler beim Anzeigen ab, damit statt einer leeren Seite ein Hinweis erscheint.
// Das gilt auch, wenn eine Seite nach einem neuen Deployment nicht mehr nachgeladen werden kann.
// React bietet dafür nur Klassen-Komponenten an.
export default class Fehlergrenze extends Component {
  state = { fehler: false };

  static getDerivedStateFromError() {
    return { fehler: true };
  }

  render() {
    if (!this.state.fehler) return this.props.children;
    return (
      <div className="error row" role="alert">
        Diese Seite konnte nicht angezeigt werden.
        <button className="btn" type="button" onClick={() => window.location.reload()}>Seite neu laden</button>
      </div>
    );
  }
}
