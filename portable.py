import os,sys
from pathlib import Path
os.chdir(Path(__file__).resolve().parent)
os.environ['DATABASE_URL']='sqlite:///local.db'
os.environ.pop('JWT_KEY',None)
os.environ.pop('ADMIN_EMAIL',None)
import init_env
import webbrowser,uvicorn
if Path('.env').exists():
    for line in Path('.env').read_text(encoding='utf-8-sig').splitlines():
        if '=' in line:
            k,v=line.split('=',1);os.environ.setdefault(k,v)
if '--pg-test' in sys.argv:
    os.environ['DATABASE_URL']='postgresql+psycopg://matrix:'+os.environ['DB_PASSWORD']+'@127.0.0.1:55439/postgres'

from http.client import HTTPConnection, HTTPException
import json

host, port = '127.0.0.1', 8766
url = f'http://{host}:{port}/'

def already_running():
    # A direct loopback connection is independent of system proxy settings.
    conn = HTTPConnection(host, port, timeout=3)
    try:
        conn.request('GET', '/openapi.json')
        response = conn.getresponse()
        return response.status == 200 and json.load(response)['info']['title'] == 'SkillMatrix'
    except (OSError, HTTPException, ValueError, KeyError, TypeError):
        return False
    finally:
        conn.close()

def open_page():
    print(f'SkillMatrix готов. Если вкладка не появилась, откройте {url}', flush=True)
    try:
        if webbrowser.open(url, new=2):
            return True
    except (OSError, webbrowser.Error) as exc:
        print(exc)
    print(f'Не удалось открыть браузер автоматически. Перейдите по адресу {url}', flush=True)
    return False

class LocalServer(uvicorn.Server):
    async def startup(self, sockets=None):
        # Loading the scientific packages takes several seconds. A second
        # launch may have finished during that interval.
        if '--open' in sys.argv and already_running():
            sys.exit(0 if open_page() else 1)
        try:
            await super().startup(sockets=sockets)
        except SystemExit as exc:
            cause = exc.__context__
            if isinstance(cause, OSError) and 10048 in (cause.errno, getattr(cause, 'winerror', None)) and '--open' in sys.argv:
                import asyncio
                for delay in (.1, .4):
                    await asyncio.sleep(delay)
                    if already_running():
                        sys.exit(0 if open_page() else 1)
                print(f'Порт {port} занят. SkillMatrix по этому адресу не отвечает.')
            raise
        if self.started and '--open' in sys.argv:
            import asyncio
            await asyncio.to_thread(open_page)

if '--open' in sys.argv and already_running():
    sys.exit(0 if open_page() else 1)

server = LocalServer(uvicorn.Config('server:app', host=host, port=port, access_log=False))
server.run()
if not server.started:
    sys.exit(1)

