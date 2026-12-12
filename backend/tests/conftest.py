import os

# settings import hone se pehle env set karna zaroori hai
os.environ.setdefault("SECRET_KEY", "test-secret-key")
os.environ["LIVEKIT_URL"] = "wss://test.livekit.cloud"
os.environ["LIVEKIT_API_KEY"] = "testkey"
os.environ["LIVEKIT_API_SECRET"] = "testsecret-testsecret-testsecret-123"

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.config import settings
from app.database import Base, get_db
from app.main import app

# env se aayi values ko pakka kar do (.env se override ho sakti hain)
settings.livekit_url = "wss://test.livekit.cloud"
settings.livekit_api_key = "testkey"
settings.livekit_api_secret = "testsecret-testsecret-testsecret-123"


@pytest.fixture()
def client():
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(bind=engine)
    TestingSession = sessionmaker(bind=engine, autoflush=False, autocommit=False)

    def override_get_db():
        db = TestingSession()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()


def register_and_login(client, email="muskan@example.com", name="Muskan", password="Muskan@1234"):
    client.post("/auth/signup", json={"name": name, "email": email, "password": password})
    res = client.post("/auth/login", data={"username": email, "password": password})
    return {"Authorization": f"Bearer {res.json()['access_token']}"}