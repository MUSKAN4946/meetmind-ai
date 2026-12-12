from datetime import datetime

from pydantic import BaseModel, EmailStr, Field, ConfigDict


class UserCreate(BaseModel):
    name: str = Field(min_length=2, max_length=100)
    email: EmailStr
    password: str = Field(min_length=8, max_length=72)


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    email: EmailStr
    created_at: datetime


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"


class MeetingCreate(BaseModel):
    title: str = Field(min_length=2, max_length=200)


class MeetingOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    room_code: str
    title: str
    status: str
    host_id: int
    created_at: datetime
    ended_at: datetime | None = None


class JoinOut(BaseModel):
    room_code: str
    livekit_url: str
    token: str