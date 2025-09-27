import os
from sqlalchemy import (
    Column,
    String,
    Integer,
    DateTime,
    Text,
    create_engine,
    ForeignKey,
)
from sqlalchemy.orm import declarative_base, relationship, sessionmaker
from sqlalchemy.types import TypeDecorator
import json


# Store JSON-like Python objects as TEXT in SQLite (automatic json.dumps/json.loads)
class JSONEncodedDict(TypeDecorator):
    """Represents an immutable structure as a JSON-encoded string.

    Uses TEXT in the DB but transparently converts to/from Python objects.
    """
    impl = Text

    def process_bind_param(self, value, dialect):
        if value is None:
            return None
        try:
            return json.dumps(value)
        except Exception:
            # as a fallback coerce to str
            return json.dumps(str(value))

    def process_result_value(self, value, dialect):
        if value is None:
            return None
        try:
            return json.loads(value)
        except Exception:
            return value
from datetime import datetime
from typing import Optional

Base = declarative_base()


class User(Base):
    __tablename__ = 'user'
    id = Column(String, primary_key=True)
    email = Column(String, unique=True, nullable=False)
    password = Column(String, nullable=False)
    name = Column(String, nullable=False)
    createdAt = Column(DateTime, default=datetime.utcnow)


class ChatSession(Base):
    __tablename__ = 'chat_session'
    id = Column(String, primary_key=True)
    title = Column(String)
    createdAt = Column(DateTime, default=datetime.utcnow)
    updatedAt = Column(DateTime, default=datetime.utcnow)
    messages = relationship('Message', back_populates='session', cascade='all, delete-orphan')
    files = relationship('File', back_populates='session', cascade='all, delete-orphan')


class Message(Base):
    __tablename__ = 'message'
    id = Column(String, primary_key=True)
    role = Column(String)
    content = Column(Text)
    timestamp = Column(DateTime, default=datetime.utcnow)
    sessionId = Column(String, ForeignKey('chat_session.id'))
    session = relationship('ChatSession', back_populates='messages')
    # SQLite does not have a native JSON column type in many environments; store
    # these as JSON-encoded text to avoid dialect-specific errors. Application
    # code may json.dumps / json.loads as needed when writing/reading.
    # Use JSONEncodedDict so application code can assign Python dict/list and the
    # ORM will store it as JSON text for SQLite compatibility.
    sources = Column(JSONEncodedDict, nullable=True)
    attachments = Column(JSONEncodedDict, nullable=True)
    analysis = Column(JSONEncodedDict, nullable=True)


class File(Base):
    __tablename__ = 'file'
    id = Column(String, primary_key=True)
    name = Column(String)
    filename = Column(String)
    mimetype = Column(String)
    size = Column(Integer)
    content = Column(Text, nullable=True)
    createdAt = Column(DateTime, default=datetime.utcnow)
    sessionId = Column(String, ForeignKey('chat_session.id'))
    session = relationship('ChatSession', back_populates='files')


def get_engine(db_path: Optional[str] = None):
    if db_path is None:
        repo_root = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
        db_path = os.path.join(repo_root, 'prisma', 'dev.db')
    uri = f"sqlite:///{db_path}"
    # enable check_same_thread False for multi-threaded use from Flask dev
    engine = create_engine(uri, connect_args={"check_same_thread": False})
    return engine


def init_db(db_path: Optional[str] = None):
    engine = get_engine(db_path)
    Base.metadata.create_all(engine)
    return sessionmaker(bind=engine)
