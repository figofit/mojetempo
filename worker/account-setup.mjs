const publicMode = "EXISTS (SELECT 1 FROM account_registration WHERE id=1 AND mode='public')";
export const setupLinkInvalid = 'Odkaz už neplatí. Požádej o novou pozvánku nebo si nech poslat nový odkaz při registraci.';

function setupOrigin(env) {
  try {
    const url = new URL(env.ITFIT_ACCOUNT_SETUP_ORIGIN || 'https://sila.itfit.cz');
    if (url.protocol === 'https:' || (url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname))) return url.origin;
  } catch {}
  return null;
}

export function mailReady(env) {
  return Boolean(env.RESEND_API_KEY?.trim() && env.ITFIT_ACCOUNT_FROM?.trim() && setupOrigin(env));
}

function publicReady(env) {
  return Boolean(mailReady(env) && env.TURNSTILE_SITE_KEY?.trim() && env.TURNSTILE_SECRET_KEY?.trim());
}

export async function registrationSettings(db, env) {
  const row = await db.prepare('SELECT mode FROM account_registration WHERE id=1').first();
  return {mode: row?.mode ?? 'invite', canInvite: mailReady(env), canOpenPublic: publicReady(env)};
}

export async function changeRegistration(db, env, mode, fail) {
  if (mode !== 'invite' && mode !== 'public') fail(400, 'Vyber platný režim registrace.');
  if (mode === 'public' && !publicReady(env)) fail(503, 'Pro veřejnou registraci nastav odesílání e-mailů a Cloudflare Turnstile.');
  await db.batch([
    db.prepare('INSERT INTO account_registration(id,mode) VALUES(1,?) ON CONFLICT(id) DO UPDATE SET mode=excluded.mode').bind(mode),
    // Closing public registration clears outstanding public links. Invitations are independent of this setting.
    db.prepare("DELETE FROM account_setup_links WHERE purpose='public' AND ?='invite'").bind(mode),
  ]);
  return registrationSettings(db, env);
}

export async function publicRegistration(db, env) {
  const settings = await registrationSettings(db, env);
  return {mode: settings.mode, siteKey: settings.canOpenPublic && settings.mode === 'public' ? env.TURNSTILE_SITE_KEY.trim() : null};
}

export async function verifyRegistrationChallenge(request, env, token, fail) {
  if (typeof token !== 'string' || !token || token.length > 2048) fail(400, 'Dokonči kontrolu proti robotům.');
  const body = new URLSearchParams({secret: env.TURNSTILE_SECRET_KEY, response: token});
  const ip = request.headers.get('CF-Connecting-IP');
  if (ip) body.set('remoteip', ip);
  let result;
  try {
    const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {method: 'POST', body, signal: AbortSignal.timeout(6000)});
    if (response.ok) result = await response.json();
  } catch {}
  if (!result) fail(503, 'Kontrola proti robotům je teď nedostupná. Zkus to za chvíli.');
  if (!result.success || result.action !== 'itfit-registration' || result.hostname !== new URL(request.url).hostname) {
    fail(400, 'Kontrola proti robotům vypršela nebo se nezdařila. Zkus ji znovu.');
  }
}

export async function issueSetupLink(db, env, login, purpose, {random, digest, fail, delivery='email'}) {
  const origin = setupOrigin(env);
  if (!origin) fail(503, 'Adresa pro aktivaci účtu není nastavená.');
  if (delivery === 'email' && !mailReady(env)) fail(503, 'Odesílání e-mailů k založení účtu zatím není nastavené.');
  const now = Date.now();
  const token = random();
  const hash = await digest(token);
  const invite = purpose === 'invite';
  const expiresAt = now + (invite ? 48 * 60 : 30) * 60_000;
  const [, reservation] = await db.batch([
    db.prepare('DELETE FROM account_setup_links WHERE expires_at<=?').bind(now),
    db.prepare(`INSERT INTO account_setup_links(token_hash,login,purpose,delivery,created_at,expires_at)
      SELECT ?,?,?,?,?,? WHERE NOT EXISTS (SELECT 1 FROM accounts WHERE login=?)
        AND NOT EXISTS (SELECT 1 FROM account_setup_links WHERE login=? AND purpose=? AND created_at>=?)
        AND (?='invite' OR ${publicMode})`).bind(hash, login, purpose, delivery, now, expiresAt, login, login, purpose, now - 60_000, purpose),
  ]);
  if (!reservation.meta.changes) {
    if (!invite) return null;
    if (await db.prepare('SELECT 1 FROM accounts WHERE login=?').bind(login).first()) fail(409, 'Pro tento e-mail už existuje účet.');
    fail(429, 'Další pozvánku pro stejný e-mail můžeš vytvořit za minutu.');
  }

  const url = new URL('/sila/ucet/', origin);
  url.hash = 'aktivace=' + token;
  if (delivery === 'link') return {login, expiresAt, url: url.href};
  const text = invite
    ? 'Ahoj, Michal ti připravil přístup do Silového deníku ITFIT. Otevři odkaz a nastav si vlastní heslo.'
    : 'Ahoj, potvrď svůj e-mail a nastav si heslo do Silového deníku ITFIT.';
  let response;
  try {
    response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {Authorization: 'Bearer ' + env.RESEND_API_KEY.trim(), 'Content-Type': 'application/json', 'Idempotency-Key': 'itfit-account-' + hash},
      body: JSON.stringify({
        from: env.ITFIT_ACCOUNT_FROM.trim(), to: [login],
        subject: invite ? 'Pozvánka do Silového deníku ITFIT' : 'Potvrď e-mail pro Silový deník ITFIT',
        text: `${text}\n\n${url.href}\n\nOdkaz je jednorázový a platí ${invite ? '48 hodin' : '30 minut'}. Pokud zprávu nečekáš, můžeš ji ignorovat.`,
      }),
      signal: AbortSignal.timeout(8000),
    });
  } catch {
    // A timed-out request may still have been delivered. Leave that link usable.
    fail(503, 'Odeslání e-mailu se nepodařilo potvrdit. Zkontroluj doručení a případně to zkus za minutu.');
  }
  if (!response.ok) {
    if (response.status < 500) await db.prepare('DELETE FROM account_setup_links WHERE token_hash=?').bind(hash).run();
    fail(503, 'E-mail se nepodařilo odeslat. Zkus to za chvíli.');
  }
  await db.prepare('UPDATE account_setup_links SET sent_at=? WHERE token_hash=?').bind(Date.now(), hash).run();
  return {login, expiresAt};
}

export async function setupLink(db, hash) {
  return db.prepare(`SELECT login FROM account_setup_links WHERE token_hash=? AND expires_at>?
    AND (purpose='invite' OR ${publicMode})`).bind(hash, Date.now()).first();
}

export async function activateSetupLink(db, account, linkHash, secrets, initialState, sessionStatements, fail) {
  const now = Date.now();
  // Old preview deployments share this database. The database guard only accepts the
  // account ID assigned to a live setup link inside this transaction.
  const [,created] = await db.batch([
    db.prepare(`UPDATE account_setup_links SET claimed_account_id=?
      WHERE token_hash=? AND expires_at>? AND (purpose='invite' OR ${publicMode})`).bind(account.id, linkHash, now),
    db.prepare(`INSERT INTO accounts(id,login,password_hash,salt,recovery_hash,created_at)
      SELECT claimed_account_id,login,?,?,?,? FROM account_setup_links WHERE token_hash=? AND claimed_account_id=?
      ON CONFLICT(login) DO NOTHING`)
      .bind(secrets.passwordHash, secrets.salt, secrets.recoveryHash, now, linkHash, account.id),
    db.prepare('INSERT INTO diaries(account_id,state,updated_at) SELECT id,?,? FROM accounts WHERE id=?').bind(initialState, now, account.id),
    db.prepare(`INSERT INTO account_email_verifications(account_id,verified_at) SELECT id,? FROM accounts WHERE id=?
      AND EXISTS (SELECT 1 FROM account_setup_links WHERE token_hash=? AND delivery='email')`).bind(now, account.id, linkHash),
    db.prepare('DELETE FROM account_setup_links WHERE login=? AND EXISTS (SELECT 1 FROM accounts WHERE login=?)').bind(account.login, account.login),
    ...sessionStatements,
  ]);
  if (!created.meta.changes) fail(400, setupLinkInvalid);
}
