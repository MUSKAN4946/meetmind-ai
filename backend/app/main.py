from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app import models  # noqa: F401  (tables register hone ke liye)
from app.config import settings
from app.database import Base, engine
from app.routers import auth, meetings

Base.metadata.create_all(bind=engine)

app = FastAPI(title=settings.app_name)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)

app.include_router(meetings.router)


@app.get("/health")
def health():
    return {"status": "ok", "app": settings.app_name}