from datetime import date
from uuid import UUID

from pydantic import AliasChoices, BaseModel, EmailStr, Field, HttpUrl


class RegisterRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    display_name: str = Field(
        min_length=2,
        max_length=120,
        validation_alias=AliasChoices("display_name", "displayName"),
    )


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"


class UserResponse(BaseModel):
    id: UUID
    email: EmailStr
    display_name: str


class ProfileUpdateRequest(BaseModel):
    email: EmailStr
    display_name: str = Field(min_length=2, max_length=120)


class PasswordChangeRequest(BaseModel):
    current_password: str = Field(min_length=8, max_length=256)
    new_password: str = Field(min_length=8, max_length=256)


class WishlistCreateRequest(BaseModel):
    title: str = Field(min_length=2, max_length=180)
    occasion: str = Field(default="Wishlist", min_length=2, max_length=80)
    event_date: date | None = None
    description: str = Field(default="", max_length=1200)
    is_public: bool = True


class WishlistUpdateRequest(BaseModel):
    title: str = Field(min_length=2, max_length=180)
    occasion: str = Field(default="Wishlist", min_length=2, max_length=80)
    event_date: date | None = None
    description: str = Field(default="", max_length=1200)
    is_public: bool = True


class WishlistItemCreateRequest(BaseModel):
    title: str = Field(min_length=2, max_length=220)
    product_url: HttpUrl | str = ""
    image_url: HttpUrl | str = ""
    price_cents: int = Field(default=0, ge=0)
    currency: str = Field(default="RUB", min_length=3, max_length=12)
    allow_group_gift: bool = False
    min_contribution_cents: int = Field(default=10000, ge=100)


class WishlistItemUpdateRequest(BaseModel):
    title: str = Field(min_length=2, max_length=220)
    product_url: HttpUrl | str = ""
    image_url: HttpUrl | str = ""
    price_cents: int = Field(default=0, ge=0)
    currency: str = Field(default="RUB", min_length=3, max_length=12)
    allow_group_gift: bool = False
    min_contribution_cents: int = Field(default=10000, ge=100)


class ReserveRequest(BaseModel):
    guest_name: str | None = Field(default=None, max_length=120)
    note: str = Field(default="", max_length=240)


class ContributeRequest(BaseModel):
    amount_cents: int = Field(ge=100)
    guest_name: str | None = Field(default=None, max_length=120)


class ProductParseRequest(BaseModel):
    url: HttpUrl
