import hashlib
import os
import secrets
import time

from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    Response,
    Cookie
)

from sqlalchemy.orm import Session

from ..database import get_db
from ..models import User, LoginSession
from ..schemas import LoginRequest, UserResponse


router = APIRouter(
    prefix="/auth",
    tags=["Authentication"]
)

SESSION_DURATION = 86400

COOKIE_SECURE = (
    os.getenv("COOKIE_SECURE", "false").lower() == "true"
)


def hash_token(token: str):
    return hashlib.sha256(token.encode()).hexdigest()


def get_current_user(
    route53_session: str | None = Cookie(default=None),
    db: Session = Depends(get_db)
):
    if not route53_session:
        raise HTTPException(
            status_code=401,
            detail="Not authenticated"
        )

    session = db.get(
        LoginSession,
        hash_token(route53_session)
    )

    if not session or session.expires_at <= time.time():
        raise HTTPException(
            status_code=401,
            detail="Invalid or expired session"
        )

    user = db.get(User, session.user_id)

    if not user:
        raise HTTPException(
            status_code=401,
            detail="User not found"
        )

    return user


@router.post("/login", response_model=UserResponse)
def login(
    credentials: LoginRequest,
    response: Response,
    db: Session = Depends(get_db)
):
    if (
        credentials.username != "demo"
        or credentials.password != "demo123"
    ):
        raise HTTPException(
            status_code=401,
            detail="Invalid username or password"
        )

    user = db.query(User).filter(
        User.username == credentials.username
    ).first()

    if not user:
        user = User(
            username="demo",
            display_name="Demo Administrator"
        )

        db.add(user)
        db.commit()
        db.refresh(user)

    token = secrets.token_urlsafe(32)

    session = LoginSession(
        id=hash_token(token),
        user_id=user.id,
        expires_at=int(time.time()) + SESSION_DURATION
    )

    db.add(session)
    db.commit()

    response.set_cookie(
        key="route53_session",
        value=token,
        httponly=True,
        secure=COOKIE_SECURE,
        max_age=SESSION_DURATION,
        samesite="lax",
        path="/"
    )

    return user


@router.get("/me", response_model=UserResponse)
def current_user(
    user: User = Depends(get_current_user)
):
    return user


@router.post("/logout")
def logout(
    response: Response,
    route53_session: str | None = Cookie(default=None),
    db: Session = Depends(get_db)
):
    if route53_session:
        session = db.get(
            LoginSession,
            hash_token(route53_session)
        )

        if session:
            db.delete(session)
            db.commit()

    response.delete_cookie(
        key="route53_session",
        path="/"
    )

    return {"message": "Logged out successfully"}