import os
import uuid
from flask import Flask, request, jsonify
from werkzeug.utils import secure_filename
import requests
from dotenv import load_dotenv
import subprocess
import re
import threading
import time
import signal
import sys
import atexit

# Text extraction
from io import BytesIO
try:
    from pdfminer.high_level import extract_text as extract_text_from_pdf
except Exception:
    extract_text_from_pdf = None

try:
    import docx
except Exception:
    docx = None

load_dotenv()

# Optional: Google Gemini (Gemini client) integration
try:
    import google.generativeai as genai  # type: ignore
except Exception:
    genai = None

# Initialize DB (SQLAlchemy) for persistence similar to Prisma
from db import init_db, get_engine, ChatSession, Message, File, User

DBSession = init_db()
db_session_factory = DBSession

UPLOAD_DIR = os.path.join(os.path.dirname(__file__), 'uploads')
os.makedirs(UPLOAD_DIR, exist_ok=True)

app = Flask(__name__)
app.config['MAX_CONTENT_LENGTH'] = 50 * 1024 * 1024  # 50MB


@app.route('/', methods=['GET'])
def index():
    return jsonify({'status': 'flask server running', 'routes': ['/upload (POST)', '/chat (POST)']})


@app.route('/status', methods=['GET'])
def status():
    return jsonify({'status': 'ok'})

# Configuration for external generation API
GEN_API_URL = os.environ.get('GEN_API_URL')
# Read the generation API key from environment only. Do NOT hardcode secrets in source.
GEN_API_KEY = os.environ.get('GEN_API_KEY')
GEN_API_KEY_HEADER = os.environ.get('GEN_API_KEY_HEADER', 'Authorization')

# Orchestration: start Next dev server and Prisma Studio when this Flask app is run.
child_processes = []


def start_dev_services():
    """Start Next.js dev server and Prisma Studio as child processes (non-blocking)."""
    project_root = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))

    # On Windows Next/webpack can emit "multiple modules differ only in casing" when the
    # working directory path uses a different drive-letter or directory casing than some
    # resolved modules (for example 'H:\' vs 'h:\'). Canonicalize the path so we pass a
    # consistently-cased cwd to subprocesses. Use GetLongPathNameW when available to get
    # the proper filesystem-cased path; fall back to abspath.
    def canonicalize_windows_path(p: str) -> str:
        if sys.platform != 'win32':
            return p
        try:
            import ctypes
            from ctypes import create_unicode_buffer, c_wchar_p, c_uint

            # Query needed length first
            GetLongPathNameW = ctypes.windll.kernel32.GetLongPathNameW
            GetLongPathNameW.argtypes = [c_wchar_p, c_wchar_p, c_uint]
            GetLongPathNameW.restype = c_uint
            buf_size = GetLongPathNameW(p, None, 0)
            if buf_size:
                buf = create_unicode_buffer(buf_size)
                res = GetLongPathNameW(p, buf, buf_size)
                if res:
                    return buf.value
        except Exception:
            # If anything fails, fall through to os.path.abspath
            pass
        return os.path.abspath(p)

    project_root = canonicalize_windows_path(project_root)

    # NOTE: Do not start the Next dev server here. The frontend should be started
    # independently by the developer using `npm run dev` as requested.
    print('[v0] Skipping Next dev server startup (start it separately with "npm run dev").')

    # Start Prisma Studio
    try:
        print('[v0] Starting Prisma Studio...')
        if sys.platform == 'win32':
            cmd_studio = 'npx prisma studio --port 5555'
            p_studio = subprocess.Popen(cmd_studio, cwd=project_root, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, shell=True)
        else:
            p_studio = subprocess.Popen(['npx', 'prisma', 'studio', '--port', '5555'], cwd=project_root, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
        child_processes.append(p_studio)
        threading.Thread(target=stream_process_output, args=(p_studio, 'prisma'), daemon=True).start()
    except Exception as e:
        print('[v0] Failed to start Prisma Studio:', e)


def stream_process_output(proc, tag):
    try:
        if proc.stdout is None:
            return
        for line in iter(proc.stdout.readline, b''):
            if not line:
                break
            try:
                print(f'[child:{tag}]', line.decode('utf-8', errors='replace').rstrip())
            except Exception:
                print(f'[child:{tag}]', line)
    except Exception as e:
        print('[v0] stream_process_output error', e)


def shutdown_children(signum=None, frame=None):
    print('[v0] Shutting down child processes...')
    for p in child_processes:
        try:
            p.terminate()
        except Exception:
            pass
    time.sleep(0.5)
    for p in child_processes:
        if p.poll() is None:
            try:
                p.kill()
            except Exception:
                pass
    print('[v0] Done.')


def extract_text(file_path, mimetype=None):
    name = file_path.lower()
    try:
        if name.endswith('.txt') or name.endswith('.md'):
            with open(file_path, 'r', encoding='utf-8', errors='ignore') as f:
                return f.read()

        if name.endswith('.pdf') and extract_text_from_pdf:
            try:
                return extract_text_from_pdf(file_path)
            except Exception as e:
                app.logger.warning('pdf extraction failed: %s', e)

        if (name.endswith('.docx') or name.endswith('.doc')) and docx:
            try:
                doc = docx.Document(file_path)
                full = []
                for p in doc.paragraphs:
                    full.append(p.text)
                return '\n'.join(full)
            except Exception as e:
                app.logger.warning('docx extraction failed: %s', e)
    except Exception as e:
        app.logger.warning('extract_text generic error: %s', e)

    return ''


def simple_summarize(text: str, max_sentences: int = 4) -> str:
    """Very small heuristic summarizer: take the first meaningful sentences up to max_sentences.
    Falls back to the first 400 characters if sentences can't be detected.
    """
    if not text:
        return ''
    # normalize whitespace
    t = re.sub(r"\s+", " ", text).strip()
    # split into sentences (simple heuristic)
    sentences = re.split(r'(?<=[.!?])\s+', t)
    picked = []
    for s in sentences:
        s = s.strip()
        if not s:
            continue
        picked.append(s)
        if len(picked) >= max_sentences:
            break
    if picked:
        return ' '.join(picked)
    # fallback to a trimmed prefix
    return (t[:400] + '...') if len(t) > 400 else t


def get_file_content_from_record(frec: dict) -> str:
    """Return content for a file record. Prefer inlined 'content'; fall back to loading from UPLOAD_DIR using 'filename'."""
    if not frec:
        return ''
    if frec.get('content'):
        return frec.get('content') or ''
    fn = frec.get('filename') or frec.get('name')
    if not fn:
        return ''
    path = os.path.join(UPLOAD_DIR, fn)
    if os.path.exists(path) and os.path.isfile(path):
        try:
            return extract_text(path)
        except Exception:
            try:
                with open(path, 'r', encoding='utf-8', errors='ignore') as fh:
                    return fh.read()
            except Exception:
                return ''
    return ''


@app.route('/upload', methods=['POST'])
def upload():
    try:
        session_id = request.form.get('sessionId', '')
        saved = []
        files = request.files.getlist('file')
        for f in files:
            filename = secure_filename(f.filename or '') or f'upload_{uuid.uuid4().hex}'
            safe_name = f"{int(__import__('time').time()*1000)}_{filename}"
            out_path = os.path.join(UPLOAD_DIR, safe_name)
            f.save(out_path)
            content = extract_text(out_path, f.mimetype)
            record = {
                'id': uuid.uuid4().hex,
                'name': filename,
                'filename': safe_name,
                'mimetype': f.mimetype,
                'size': os.path.getsize(out_path),
                'content': content,
                'sessionId': session_id,
            }
            saved.append(record)
            # Persist file record to DB
            s = None
            try:
                s = db_session_factory()
                # ensure session exists
                sess = None
                if session_id:
                    sess = s.query(ChatSession).filter_by(id=session_id).one_or_none()
                    if not sess:
                        sess = ChatSession(id=session_id, title='uploaded session')
                        s.add(sess)
                db_file = File(id=record['id'], name=record['name'], filename=record['filename'], mimetype=record['mimetype'], size=record['size'], content=record['content'], session=sess)
                s.add(db_file)
                s.commit()
            except Exception:
                app.logger.exception('prisma-equivalent save failed for file')
            finally:
                if s is not None:
                    try:
                        s.close()
                    except Exception:
                        pass
        return jsonify({'files': saved})
    except Exception as e:
        app.logger.exception('upload failed')
        return jsonify({'error': str(e)}), 500


@app.route('/chat', methods=['POST'])
def chat():
    try:
        payload = request.get_json(force=True)
        if not payload or 'content' not in payload:
            return jsonify({'error': 'Missing content'}), 400

        content = payload['content']
        files = payload.get('files', [])
        # ensure we have a session_id early so it's available in all scopes
        session_id = payload.get('sessionId') or uuid.uuid4().hex
    # Build prompt/context
        context_parts = []
        for f in files:
            content_for_file = get_file_content_from_record(f)
            if content_for_file:
                snippet = content_for_file[:2000]
                context_parts.append(f"File: {f.get('name','file')}\n{snippet}")

        context_text = '\n\n'.join(context_parts)
        prompt = f"Context:\n{context_text}\n\nUser:\n{content}\n\nPlease answer concisely and conversationally."

        # persist the incoming user message and session to DB
        s = None
        try:
            s = db_session_factory()
            db_sess = s.query(ChatSession).filter_by(id=session_id).one_or_none()
            if not db_sess:
                db_sess = ChatSession(id=session_id, title=content[:50])
                s.add(db_sess)
            user_msg = Message(id=uuid.uuid4().hex, role='user', content=content, session=db_sess)
            s.add(user_msg)
            s.commit()
        except Exception:
            app.logger.exception('db save failed for user message')
        finally:
            if 's' in locals() and s is not None:
                try:
                    s.close()
                except Exception:
                    pass

        # Prefer Google Gemini client if GEMINI_API_KEY present (uses google-generative-ai)
        GEMINI_API_KEY = os.environ.get('GEMINI_API_KEY')
        if GEMINI_API_KEY and genai is not None:
            try:
                # Use the user's provided pattern: configure client and call the model
                genai.configure(api_key=GEMINI_API_KEY)
                # Model name may be adjusted; gemini-1.5-flash is used here per your snippet
                model = genai.GenerativeModel("gemini-1.5-flash")
                # Some client versions accept generate_content(prompt) returning an object with .text
                resp = model.generate_content(prompt)
                text = None
                try:
                    text = getattr(resp, 'text', None) or (resp.get('text') if isinstance(resp, dict) else None)
                except Exception:
                    text = str(resp)

                assistant = {'id': uuid.uuid4().hex, 'role': 'assistant', 'content': text}
                # persist assistant response
                s = None
                try:
                    s = db_session_factory()
                    sess = s.query(ChatSession).filter_by(id=session_id).one_or_none()
                    if sess:
                        assist_msg = Message(id=assistant['id'], role='assistant', content=assistant['content'], session=sess)
                        s.add(assist_msg)
                        s.commit()
                except Exception:
                    app.logger.exception('db save failed for assistant message (gemini)')
                finally:
                    if 's' in locals() and s is not None:
                        try:
                            s.close()
                        except Exception:
                            pass
                return jsonify({'assistantMessage': assistant})
            except Exception:
                app.logger.exception('gemini client error')

        # Call external generation API if configured (legacy HTTP gateway)
        if GEN_API_URL and GEN_API_KEY:
            headers = {GEN_API_KEY_HEADER: GEN_API_KEY, 'Content-Type': 'application/json'}
            body = {
                'prompt': prompt,
                'max_tokens': 512,
                # adapt this shape depending on target open-source API
            }
            try:
                resp = requests.post(GEN_API_URL, headers=headers, json=body, timeout=30)
                try:
                    resp.raise_for_status()
                    data = resp.json()
                    # assume response contains 'text' or 'output' key, try common places
                    text = data.get('text') or data.get('output') or data.get('result') or data
                    # if nested
                    if isinstance(text, dict):
                        # try to stringify
                        text = text.get('text') or text.get('output') or str(text)
                    assistant = {
                        'id': uuid.uuid4().hex,
                        'role': 'assistant',
                        'content': text,
                    }
                    # persist assistant response
                    s = None
                    try:
                        s = db_session_factory()
                        sess = s.query(ChatSession).filter_by(id=session_id).one_or_none()
                        if sess:
                            assist_msg = Message(id=assistant['id'], role='assistant', content=assistant['content'], session=sess)
                            s.add(assist_msg)
                            s.commit()
                    except Exception:
                        app.logger.exception('db save failed for assistant message')
                    finally:
                        if 's' in locals() and s is not None:
                            try:
                                s.close()
                            except Exception:
                                pass
                    return jsonify({'assistantMessage': assistant})
                except Exception:
                    app.logger.exception('generation api error')
                    # fall through to fallback
            except Exception:
                # network / DNS / connection errors should not cause a 500; fall back to local summarizer
                app.logger.exception('generation api request failed')

        # Fallback: use local summarizer if files provided or summarize the question
        try:
            if files:
                parts = []
                for f in files:
                    c = get_file_content_from_record(f)
                    if c:
                        parts.append(c)
                combined = '\n\n'.join(parts)
                summary = simple_summarize(combined, max_sentences=6)
                reply = f"Summary of uploaded documents: {summary}"
            else:
                # summarize the user's query or echo concisely
                reply = simple_summarize(content, max_sentences=3) or f"Thanks — I reviewed that. {content[:200]}"
        except Exception:
            reply = f"Thanks — I reviewed the materials. Here's a concise answer to: {content[:200]}"
        assistant = {'id': uuid.uuid4().hex, 'role': 'assistant', 'content': reply}
        return jsonify({'assistantMessage': assistant})

    except Exception as e:
        app.logger.exception('chat error')
        return jsonify({'error': str(e)}), 500


@app.route('/api/auth/register', methods=['POST'])
def register():
    s = None
    try:
        payload = request.get_json(force=True)
        email = payload.get('email')
        password = payload.get('password')
        name = payload.get('name') or email.split('@')[0]
        if not email or not password:
            return jsonify({'error': 'email and password required'}), 400
        s = db_session_factory()
        existing = s.query(User).filter_by(email=email).one_or_none()
        if existing:
            return jsonify({'error': 'user exists'}), 400
        u = User(id=uuid.uuid4().hex, email=email, password=password, name=name)
        s.add(u)
        s.commit()
        return jsonify({'ok': True, 'user': {'email': u.email, 'name': u.name, 'id': u.id}})
    except Exception as e:
        app.logger.exception('register error')
        return jsonify({'error': str(e)}), 500
    finally:
        if 's' in locals() and s is not None:
            try:
                s.close()
            except Exception:
                pass


@app.route('/api/auth/login', methods=['POST'])
def login():
    s = None
    try:
        payload = request.get_json(force=True)
        email = payload.get('email')
        password = payload.get('password')
        if not email or not password:
            return jsonify({'error': 'email and password required'}), 400
        s = db_session_factory()
        user = s.query(User).filter_by(email=email).one_or_none()
        if not user or user.password != password:
            return jsonify({'error': 'invalid credentials'}), 401
        return jsonify({'ok': True, 'user': {'email': user.email, 'name': user.name, 'id': user.id}})
    except Exception as e:
        app.logger.exception('login error')
        return jsonify({'error': str(e)}), 500
    finally:
        if 's' in locals() and s is not None:
            try:
                s.close()
            except Exception:
                pass


if __name__ == '__main__':
    # Start child dev services (Next dev server + Prisma Studio)
    try:
        start_dev_services()
    except Exception as e:
        print('[v0] start_dev_services error', e)

    # Register shutdown handlers to ensure child processes are terminated
    signal.signal(signal.SIGINT, shutdown_children)
    try:
        signal.signal(signal.SIGTERM, shutdown_children)
    except Exception:
        # SIGTERM may not exist on Windows in the same way
        pass
    atexit.register(shutdown_children)

    try:
        app.run(host='0.0.0.0', port=int(os.environ.get('FLASK_PORT', 5001)), debug=os.environ.get('FLASK_DEBUG', '1') == '1')
    finally:
        shutdown_children()
