from pathlib import Path
from secrets import token_hex
p=Path('.env')
if not p.exists():
    p.write_text('DB_PASSWORD='+token_hex(24)+'\nJWT_KEY='+token_hex(40)+'\n')
