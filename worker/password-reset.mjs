import {accountRole} from './admin.mjs';
import {mailReady} from './account-setup.mjs';

export const invalidReset = 'Odkaz už neplatí nebo byl použit. Požádej správce ITFIT o nový.';
export const resetHours = 24;
const lifetime = resetHours * 60 * 60_000;

function resetOrigin(request) {
  // Never send a credential to an origin chosen by the caller or a preview.
  const source = new URL(request.url);
  if (source.protocol === 'http:' && ['localhost','127.0.0.1'].includes(source.hostname)) return source.origin;
  return 'https://sila.itfit.cz';
}

async function sendMail(env, login, url, requestId, fail) {
  let response;
  try {
    response = await fetch('https://api.resend.com/emails', {
      method:'POST', redirect:'error', signal:AbortSignal.timeout(8000),
      headers:{'Content-Type':'application/json', Authorization:'Bearer ' + env.RESEND_API_KEY.trim(),
        'Idempotency-Key':'itfit-reset-' + requestId},
      body:JSON.stringify({
        from:env.ITFIT_ACCOUNT_FROM.trim(), to:[login], subject:'Obnova hesla do deníků ITFIT',
        text:'Ahoj,\n\nsprávce ITFIT ti připravil odkaz na nastavení nového hesla do deníků ITFIT.\n\n' +
          url + '\n\nOdkaz platí ' + resetHours + ' hodin od vytvoření a funguje jen jednou. Nové heslo bude platit i pro Sílu. ' +
          'Heslo do WordPressu a Vaultu se nezmění.\n\nPokud jsi o obnovu nežádal/a, odkaz neotvírej a ozvi se správci. ' +
          'Heslo, odkaz ani obnovovací klíč nikomu neposílej.\n\nITFIT',
      }),
    });
  } catch {
    // A mail provider timeout can occur after acceptance. Never expose the token as fallback.
    fail(503,'Odeslání se nepodařilo potvrdit. Zkontroluj doručení, případně za minutu vystav nový odkaz.');
  }
  return response.ok;
}

export async function issuePasswordReset(db,env,request,admin,data,{random,digest,fail,passwordHash,equal}) {
  const {accountId,login,delivery,adminPassword,confirmed} = data;
  if (typeof accountId !== 'string' || !/^[a-zA-Z0-9_-]{1,128}$/.test(accountId) ||
      typeof login !== 'string' || !['email','link'].includes(delivery)) fail(400,'Vyber účet a způsob předání.');
  if (delivery === 'email' && !mailReady(env)) fail(503,'Odesílání e-mailů není zapnuté. Použij osobní předání.');
  const actor = await db.prepare('SELECT salt,password_hash FROM accounts WHERE id=?').bind(admin.id).first();
  if (!actor || typeof adminPassword !== 'string' || !adminPassword || adminPassword.length > 128 ||
      !equal(await passwordHash(adminPassword,actor.salt),actor.password_hash)) fail(403,'Heslo správce nesouhlasí.');
  const target = await db.prepare(`SELECT a.id,a.login,a.salt,v.verified_at FROM accounts a
    LEFT JOIN account_email_verifications v ON v.account_id=a.id WHERE a.id=?`).bind(accountId).first();
  if (!target || target.login !== login) fail(409,'Účet se změnil. Otevři znovu seznam uživatelů.');
  if ((!target.verified_at || delivery === 'link') && confirmed !== true)
    fail(400,'Před předáním odkazu ověř, komu účet patří.');
  // A legacy login could contain address-list characters. Only send to one plain mailbox.
  if (delivery === 'email' && !validRecipient(target.login)) fail(400,'Pro tuto adresu použij osobní předání.');

  const token = random(), tokenHash = await digest(token), requestId = crypto.randomUUID();
  const now = Date.now(), expiresAt = now + lifetime;
  const [,reserved] = await db.batch([
    db.prepare('DELETE FROM account_password_resets WHERE expires_at<=?').bind(now),
    db.prepare(`INSERT INTO account_password_resets
      (account_id,request_id,token_hash,account_salt,login,issued_by,delivery,created_at,expires_at)
      SELECT id,?,?,salt,?,?,?,?,? FROM accounts WHERE id=? AND login=? AND salt=?
        AND EXISTS(SELECT 1 FROM accounts WHERE id=? AND salt=?)
      ON CONFLICT(account_id) DO UPDATE SET request_id=excluded.request_id,token_hash=excluded.token_hash,
        account_salt=excluded.account_salt,login=excluded.login,issued_by=excluded.issued_by,
        delivery=excluded.delivery,created_at=excluded.created_at,expires_at=excluded.expires_at
      WHERE account_password_resets.created_at<=?`)
      .bind(requestId,tokenHash,target.login,admin.id,delivery,now,expiresAt,target.id,target.login,target.salt,admin.id,actor.salt,now-60_000),
  ]);
  if (!reserved.meta.changes) fail(429,'Počkej minutu a znovu zkontroluj účet. Nový odkaz nahradí předchozí.');
  const url = new URL('/ucet/obnova/',resetOrigin(request));
  url.hash = 'obnova=' + token;
  const receipt = {requestId,delivery,expiresAt};
  if (delivery === 'link') return {...receipt,url:url.href,canCompose:validRecipient(target.login)};
  if (!await sendMail(env,target.login,url.href,requestId,fail)) {
    await db.prepare('DELETE FROM account_password_resets WHERE request_id=?').bind(requestId).run();
    fail(503,'Poštovní služba zprávu nepřijala. Zkus to znovu nebo použij osobní předání.');
  }
  return receipt;
}

export const validRecipient = login => /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,63}$/i.test(login);

export async function finishPasswordReset(db,env,token,password,{random,digest,fail,passwordHash}) {
  if (typeof token !== 'string' || !/^[0-9a-f]{64}$/.test(token)) fail(400,invalidReset);
  const hash = await digest(token);
  const grant = await db.prepare(`SELECT r.account_id,r.issued_by,r.request_id,
      EXISTS(SELECT 1 FROM diary_links WHERE owner_id=r.account_id AND id='olda') AS olda
    FROM account_password_resets r JOIN accounts a ON a.id=r.account_id AND a.salt=r.account_salt AND a.login=r.login
    WHERE r.token_hash=? AND r.expires_at>?`).bind(hash,Date.now()).first();
  if (!grant || accountRole({id:grant.issued_by},env) !== 'admin') fail(400,invalidReset);
  const salt = random(), recoveryCode = random();
  const newPassword = await passwordHash(password,salt), recoveryHash = await digest(recoveryCode);
  // Recheck expiry and version at write time. Only the winning transaction may
  // revoke sessions or consume a link. A key-based recovery also changes salt.
  const [changed] = await db.batch([
    db.prepare(`UPDATE accounts SET password_hash=?,salt=?,recovery_hash=? WHERE id=?
      AND EXISTS(SELECT 1 FROM account_password_resets r WHERE r.account_id=accounts.id
        AND r.account_salt=accounts.salt AND r.login=accounts.login AND r.request_id=?
        AND r.token_hash=? AND r.expires_at>?)`)
      .bind(newPassword,salt,recoveryHash,grant.account_id,grant.request_id,hash,Date.now()),
    db.prepare('DELETE FROM sessions WHERE account_id=? AND EXISTS(SELECT 1 FROM accounts WHERE id=? AND salt=?)')
      .bind(grant.account_id,grant.account_id,salt),
    db.prepare('DELETE FROM account_password_resets WHERE request_id=? AND EXISTS(SELECT 1 FROM accounts WHERE id=? AND salt=?)')
      .bind(grant.request_id,grant.account_id,salt),
  ]);
  if (!changed.meta.changes) fail(400,invalidReset);
  return {recoveryCode,olda:Boolean(grant.olda)};
}
