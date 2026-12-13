"""Seed one-time account setup links in a smoke test's isolated D1 database."""

import hashlib
import secrets
import subprocess
import time


def seed_setup_links(command, cwd, environment, state_dir, logins, worker_env=None):
    tokens = {login: secrets.token_hex(32) for login in logins}
    now = int(time.time() * 1000)
    statements = []
    for login, token in tokens.items():
        token_hash = hashlib.sha256(token.encode()).hexdigest()
        login = login.replace("'", "''")
        statements.append(
            'INSERT INTO account_setup_links(token_hash,login,purpose,created_at,expires_at,sent_at) '
            f"VALUES('{token_hash}','{login}','invite',{now},{now + 600000},{now});"
        )
    arguments = ['d1', 'execute', 'DB', '--local', '--persist-to', str(state_dir), '--command', ' '.join(statements)]
    if worker_env:
        arguments.extend(['--env', worker_env])
    subprocess.run([*command, *arguments], cwd=cwd, env=environment, check=True, capture_output=True, text=True)
    return tokens
