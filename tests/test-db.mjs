import {DatabaseSync} from 'node:sqlite';
import {createHash,randomBytes} from 'node:crypto';
export function testDatabase() {
  const sqlite=new DatabaseSync(':memory:');
  const operations=new WeakMap();
  const db={
    prepare(sql){
      const bound=(values=[])=>{
        const run=()=>({meta:{changes:Number(sqlite.prepare(sql).run(...values).changes)}});
        const statement={bind:(...next)=>bound(next.map(v=>v instanceof ArrayBuffer?new Uint8Array(v):v)),
          first:async()=>sqlite.prepare(sql).get(...values)||null,
          all:async()=>({results:sqlite.prepare(sql).all(...values)}),run:async()=>run()};
        operations.set(statement,run);
        return statement;
      };
      return bound();
    },
    async batch(statements){
      sqlite.exec('BEGIN');
      try{const results=statements.map(statement=>operations.get(statement)());sqlite.exec('COMMIT');return results;}
      catch(error){sqlite.exec('ROLLBACK');throw error;}
    },
    withSession:()=>db,
  };
  return {db,sqlite};
}

// Test accounts redeem ordinary invitations after the worker initializes its schema.
export function fixtureSetupLink(sqlite,login,{createdAt=Date.now(),expiresAt=createdAt+60_000,purpose='invite'}={}) {
  const token=randomBytes(32).toString('hex');
  sqlite.prepare('INSERT INTO account_setup_links(token_hash,login,purpose,created_at,expires_at,sent_at) VALUES(?,?,?,?,?,?)')
    .run(createHash('sha256').update(token).digest('hex'),login,purpose,createdAt,expiresAt,createdAt);
  return token;
}
