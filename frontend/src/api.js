import { api } from './lib/api.js';

export function listeAendern(id, entfernen) {
  return entfernen
    ? api('beobachtungsliste/' + id, { method: 'DELETE' })
    : api('beobachtungsliste', { method: 'POST', body: { wertpapier_id: id } });
}

export function speichern(tage, id) {
  return api('einstellungen', {
    method: 'PUT',
    body: { standard_zeitraum_tage: tage, standard_wertpapier_id: id },
  });
}
