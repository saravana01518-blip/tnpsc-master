import os
from sqlalchemy import create_engine
from sqlalchemy.orm import declarative_base, sessionmaker
from dotenv import load_dotenv

load_dotenv()

# By default, use MySQL connection URL.
# Example: mysql+pymysql://root:password@localhost:3306/tnpsc_master
DEFAULT_MYSQL_URL = "mysql+pymysql://root:root@localhost:3306/tnpsc_master?charset=utf8mb4"
DATABASE_URL = os.getenv("DATABASE_URL", DEFAULT_MYSQL_URL)

# Allow SQLite fallback for instant zero-dependency testing & dev if specified or if MySQL unavailable
is_sqlite = DATABASE_URL.startswith("sqlite")

connect_args = {"check_same_thread": False} if is_sqlite else {"charset": "utf8mb4"}

engine = create_engine(
    DATABASE_URL,
    connect_args=connect_args,
    pool_pre_ping=True,
    pool_recycle=3600 if not is_sqlite else -1,
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
