// API-Schlüssel der Datenquellen. In Azure sind die Einstellungen Verweise auf den Key Vault.
// Kann Azure einen Verweis nicht auflösen, steht statt des Schlüssels der Verweis selbst in der Variable.
export function schluessel(name, env = process.env) {
  const wert = env[name]?.trim();
  if (!wert || wert.startsWith('@Microsoft.KeyVault(')) {
    throw new Error(`${name} fehlt. Schlüssel im Key Vault ablegen, siehe import/README.md.`);
  }
  return wert;
}
