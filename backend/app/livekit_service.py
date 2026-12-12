from fastapi import HTTPException
from livekit import api

from app.config import settings


def create_livekit_token(*, room_code: str, user_id: int, user_name: str, is_host: bool) -> str:
    if not (settings.livekit_url and settings.livekit_api_key and settings.livekit_api_secret):
        raise HTTPException(status_code=503, detail="LiveKit is not configured on the server")

    grants = api.VideoGrants(room_join=True, room=room_code, room_admin=is_host)
    token = (
        api.AccessToken(settings.livekit_api_key, settings.livekit_api_secret)
        .with_identity(str(user_id))
        .with_name(user_name)
        .with_grants(grants)
    )
    return token.to_jwt()