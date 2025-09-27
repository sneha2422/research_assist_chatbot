import os
import sys
import io
import json

repo_root = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
if repo_root not in sys.path:
    sys.path.insert(0, repo_root)

from flask_server.app import app

# create a small text file stream to upload
TEST_TEXT = "This is a short test document. It contains a couple of sentences to be summarized.\nSecond sentence here.\nThird sentence." 

def run_integration():
    with app.test_client() as c:
        # 1) do upload
        # Build multipart form-data. For Flask test client, include file tuples in the
        # data mapping as (fileobj, filename)
        data = {
            'sessionId': 'itest-session-1',
            'file': (io.BytesIO(TEST_TEXT.encode('utf-8')), 'testdoc.txt')
        }
        resp = c.post('/upload', data=data, content_type='multipart/form-data')

        print('upload status', resp.status_code)
        try:
            up_json = resp.get_json()
        except Exception:
            up_json = None
        print('upload json:', up_json)

        files = []
        if up_json and up_json.get('files'):
            files = up_json['files']

        # 2) call chat referencing the uploaded file
        payload = {'sessionId': 'itest-session-1', 'content': 'Summarize the uploaded file', 'files': files}
        creq = c.post('/chat', json=payload)
        print('chat status', creq.status_code)
        try:
            print('chat json:', json.dumps(creq.get_json(), indent=2))
        except Exception:
            print('chat text:', creq.get_data(as_text=True))

if __name__ == '__main__':
    run_integration()
