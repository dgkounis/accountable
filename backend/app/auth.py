"""The sign-in token check and the current user (D14, R26, R27).

Every router depends on `current_user`, so no API route answers without a valid Supabase
access token. The user always comes from the token, never from the request body.
"""

from dataclasses import dataclass
from typing import Annotated, Any, Protocol

import jwt
from fastapi import Depends, HTTPException, Request
from sqlalchemy import Connection, select, update
from sqlalchemy.dialects import postgresql, sqlite

from backend.app import clock
from backend.app.db import Conn, users

# Supabase's asymmetric signing keys. HS256 (a shared secret) and "none" are never accepted.
ALGORITHMS = ["ES256", "RS256"]
AUDIENCE = "authenticated"
LEEWAY_SECONDS = 5  # for clocks that drift a little
KEYS_TIMEOUT_SECONDS = 10
# A token naming a key we don't have reads the keys again, but at most this often, so tokens
# with made-up key ids can't make the backend call Supabase on every request.
KEYS_REFRESH_COOLDOWN_SECONDS = 30

SIGN_IN = "Sign in to continue"
KEYS_UNAVAILABLE = "Couldn't check your sign-in right now. Try again in a moment."
NOT_SET_UP = "Sign-in isn't set up: SUPABASE_URL is missing."


@dataclass(frozen=True)
class User:
    id: str
    name: str
    email: str | None


class SigningKeys(Protocol):
    """Where the public keys that check tokens come from.

    `key_for` raises `jwt.PyJWKClientConnectionError` when the keys can't be read, and another
    `jwt.PyJWKClientError` when no key matches the token.
    """

    def key_for(self, token: str) -> Any: ...


class SupabaseSigningKeys:
    """Supabase's public signing keys, read the first time they're needed and kept in memory.

    PyJWT's client reads them again when a token names a key it doesn't have, at most once
    every KEYS_REFRESH_COOLDOWN_SECONDS.
    """

    def __init__(self, supabase_url: str) -> None:
        self._client = jwt.PyJWKClient(
            f"{supabase_url}/auth/v1/.well-known/jwks.json",
            timeout=KEYS_TIMEOUT_SECONDS,
            cooldown_duration=KEYS_REFRESH_COOLDOWN_SECONDS,
        )

    def key_for(self, token: str) -> Any:
        return self._client.get_signing_key_from_jwt(token).key


@dataclass(frozen=True)
class TokenCheck:
    """What a token must match: the signing keys and the issuer. No keys means not set up."""

    keys: SigningKeys | None
    issuer: str

    def claims(self, token: str) -> dict[str, Any]:
        if self.keys is None:
            raise HTTPException(503, NOT_SET_UP)
        try:
            key = self.keys.key_for(token)
            return jwt.decode(
                token,
                key,
                algorithms=ALGORITHMS,
                audience=AUDIENCE,
                issuer=self.issuer,
                leeway=LEEWAY_SECONDS,
                options={"require": ["exp", "sub", "aud", "iss"]},
            )
        except jwt.PyJWKClientConnectionError as error:
            # Refusing would sign everyone out because Supabase is unreachable (plan risk 4).
            raise HTTPException(503, KEYS_UNAVAILABLE) from error
        except (jwt.PyJWKClientError, jwt.InvalidTokenError) as error:
            raise _sign_in() from error


def token_check_for(supabase_url: str, keys: SigningKeys | None = None) -> TokenCheck:
    """The check for this Supabase project. Tests pass their own keys."""
    if keys is None and supabase_url:
        keys = SupabaseSigningKeys(supabase_url)
    return TokenCheck(keys=keys, issuer=f"{supabase_url}/auth/v1")


def _sign_in() -> HTTPException:
    return HTTPException(401, SIGN_IN, headers={"WWW-Authenticate": "Bearer"})


def _bearer_token(request: Request) -> str:
    scheme, _, token = request.headers.get("authorization", "").partition(" ")
    if scheme.lower() != "bearer" or not token.strip():
        raise _sign_in()
    return token.strip()


def user_from_claims(claims: dict[str, Any]) -> User:
    """The display name, or the email when there's none (decision 14)."""
    email = (claims.get("email") or "").strip() or None
    metadata = claims.get("user_metadata") or {}
    display_name = str(metadata.get("display_name") or "").strip()
    return User(
        id=str(claims["sub"]), name=display_name or email or str(claims["sub"]), email=email
    )


def remember_user(conn: Connection, user: User) -> None:
    """Write the user's row when it's new or their name or email changed, and not otherwise."""
    found = conn.execute(
        select(users.c.name, users.c.email).where(users.c.id == user.id)
    ).one_or_none()
    if found is None:
        _insert_if_missing(conn, user)
    elif (found.name, found.email) != (user.name, user.email):
        conn.execute(
            update(users).where(users.c.id == user.id).values(name=user.name, email=user.email)
        )


def _insert_if_missing(conn: Connection, user: User) -> None:
    """Two first requests at once both try to insert; the second does nothing (plan risk 5)."""
    dialect_insert = postgresql.insert if conn.dialect.name == "postgresql" else sqlite.insert
    now = clock.now()
    conn.execute(
        dialect_insert(users)
        .values(id=user.id, name=user.name, email=user.email, created_at=now, updated_at=now)
        .on_conflict_do_nothing(index_elements=[users.c.id])
    )


def signed_in_user(request: Request) -> User:
    """FastAPI dependency: the user from a valid token, or 401. It needs no database
    connection, so a request without a good token never opens one."""
    check: TokenCheck = request.app.state.token_check
    return user_from_claims(check.claims(_bearer_token(request)))


def current_user(user: Annotated[User, Depends(signed_in_user)], conn: Conn) -> User:
    """FastAPI dependency: the signed-in user, with their `users` row up to date."""
    remember_user(conn, user)
    return user


CurrentUser = Annotated[User, Depends(current_user)]
