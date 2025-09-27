import os
import sys
import json

# ensure repo root is on path
repo_root = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
if repo_root not in sys.path:
    sys.path.insert(0, repo_root)

from flask_server.app import app

if __name__ == '__main__':
    with app.test_client() as c:
        payload = {'content': 'Hello from test client', 'files': []}
        resp = c.post('/chat', json=payload)
        print('status_code:', resp.status_code)
        try:
            print('json:', resp.get_json())
        except Exception:
            print('text:', resp.get_data(as_text=True))
