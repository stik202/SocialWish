from typing import Any
from uuid import UUID

from fastapi import Depends, FastAPI, HTTPException, WebSocket, WebSocketDisconnect, status
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import func, select, text
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import aliased

from app.autofill import parse_product_url
from app.config import settings
from app.db import Base, engine, get_db
from app.deps import get_current_user, require_owner, require_user
from app.models import Contribution, ItemStatus, Reservation, User, Wishlist, WishlistItem
from app.realtime import hub
from app.schemas import (
    ContributeRequest,
    LoginRequest,
    PasswordChangeRequest,
    ProductParseRequest,
    ProfileUpdateRequest,
    RegisterRequest,
    ReserveRequest,
    TokenResponse,
    UserResponse,
    WishlistCreateRequest,
    WishlistItemCreateRequest,
    WishlistItemUpdateRequest,
    WishlistUpdateRequest,
)
from app.security import create_access_token, hash_password, verify_password

app = FastAPI(title=settings.app_name)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.frontend_origin, "http://localhost:3000", "http://127.0.0.1:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
async def health() -> dict[str, str]:
    return {"status": "ok"}


@app.on_event("startup")
async def on_startup() -> None:
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
        await conn.execute(text("ALTER TABLE wishlists ADD COLUMN IF NOT EXISTS is_locked BOOLEAN NOT NULL DEFAULT FALSE"))
        await conn.execute(text("ALTER TABLE wishlists ADD COLUMN IF NOT EXISTS event_date DATE"))


async def _reservation_counts(db: AsyncSession, item_ids: list[UUID]) -> dict[UUID, int]:
    if not item_ids:
        return {}
    rows = (
        await db.execute(
            select(Reservation.item_id, func.count(Reservation.id))
            .where(Reservation.item_id.in_(item_ids), Reservation.is_active.is_(True))
            .group_by(Reservation.item_id)
        )
    ).all()
    return {row[0]: int(row[1]) for row in rows}


async def _contribution_stats(db: AsyncSession, item_ids: list[UUID]) -> tuple[dict[UUID, int], dict[UUID, int]]:
    if not item_ids:
        return {}, {}
    rows = (
        await db.execute(
            select(
                Contribution.item_id,
                func.coalesce(func.sum(Contribution.amount_cents), 0),
                func.count(Contribution.id),
            )
            .where(Contribution.item_id.in_(item_ids))
            .group_by(Contribution.item_id)
        )
    ).all()
    totals = {row[0]: int(row[1]) for row in rows}
    counts = {row[0]: int(row[2]) for row in rows}
    return totals, counts


async def _contributors(db: AsyncSession, item_ids: list[UUID]) -> dict[UUID, list[dict[str, Any]]]:
    if not item_ids:
        return {}
    rows = (
        await db.execute(
            select(
                Contribution.item_id,
                Contribution.amount_cents,
                Contribution.guest_name,
                User.display_name,
            )
            .outerjoin(User, User.id == Contribution.user_id)
            .where(Contribution.item_id.in_(item_ids))
            .order_by(Contribution.created_at.asc())
        )
    ).all()
    grouped: dict[UUID, list[dict[str, Any]]] = {}
    for item_id, amount_cents, guest_name, display_name in rows:
        grouped.setdefault(item_id, []).append(
            {"name": display_name or guest_name or "Anonymous", "amount_cents": int(amount_cents)}
        )
    return grouped


def _item_snapshot(
    item: WishlistItem,
    reserved: bool,
    contributed_cents: int,
    contributors_count: int,
    contributors: list[dict[str, Any]],
    owner_view: bool,
) -> dict[str, Any]:
    target = max(item.price_cents, 0)
    progress = int((contributed_cents / target) * 100) if target > 0 else 0
    can_edit = owner_view and (not reserved) and contributed_cents == 0 and item.status == ItemStatus.active
    return {
        "id": str(item.id),
        "title": item.title,
        "product_url": item.product_url,
        "image_url": item.image_url,
        "price_cents": item.price_cents,
        "currency": item.currency,
        "allow_group_gift": item.allow_group_gift,
        "min_contribution_cents": item.min_contribution_cents,
        "status": item.status.value,
        "is_reserved": reserved,
        "can_edit": can_edit,
        "contributed_cents": contributed_cents,
        "contributors_count": contributors_count,
        "progress_percent": min(progress, 100),
        # Keep contributor identities private on wishlist pages.
        "contributors": [],
    }


async def _wishlist_response(db: AsyncSession, wishlist: Wishlist, owner_view: bool) -> dict[str, Any]:
    items = (await db.scalars(select(WishlistItem).where(WishlistItem.wishlist_id == wishlist.id))).all()
    item_ids = [item.id for item in items]

    reservation_counts = await _reservation_counts(db, item_ids)
    contribution_sums, contributor_counts = await _contribution_stats(db, item_ids)
    contributor_lists = await _contributors(db, item_ids) if not owner_view else {}

    visible_items = [item for item in items if item.status.value != "deleted"]
    payload_items = [
        _item_snapshot(
            item=item,
            reserved=reservation_counts.get(item.id, 0) > 0,
            contributed_cents=contribution_sums.get(item.id, 0),
            contributors_count=contributor_counts.get(item.id, 0),
            contributors=contributor_lists.get(item.id, []),
            owner_view=owner_view,
        )
        for item in visible_items
    ]

    return {
        "id": str(wishlist.id),
        "title": wishlist.title,
        "occasion": wishlist.occasion,
        "event_date": wishlist.event_date.isoformat() if wishlist.event_date else None,
        "description": wishlist.description,
        "public_slug": wishlist.public_slug,
        "is_public": wishlist.is_public,
        "is_locked": wishlist.is_locked,
        "owner_view": owner_view,
        "items": payload_items,
    }


@app.post("/auth/register", response_model=TokenResponse)
async def register(payload: RegisterRequest, db: AsyncSession = Depends(get_db)) -> TokenResponse:
    existing = await db.scalar(select(User).where(User.email == payload.email.lower()))
    if existing:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Email already registered")
    user = User(
        email=payload.email.lower(),
        password_hash=hash_password(payload.password),
        display_name=payload.display_name.strip(),
    )
    db.add(user)
    await db.commit()
    await db.refresh(user)
    return TokenResponse(access_token=create_access_token(user.id))


@app.post("/auth/login", response_model=TokenResponse)
async def login(payload: LoginRequest, db: AsyncSession = Depends(get_db)) -> TokenResponse:
    user = await db.scalar(select(User).where(User.email == payload.email.lower()))
    if user is None or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid credentials")
    return TokenResponse(access_token=create_access_token(user.id))


@app.get("/me", response_model=UserResponse)
async def me(user: User = Depends(require_user)) -> UserResponse:
    return UserResponse(id=user.id, email=user.email, display_name=user.display_name)


@app.put("/me", response_model=UserResponse)
async def update_me(
    payload: ProfileUpdateRequest,
    user: User = Depends(require_user),
    db: AsyncSession = Depends(get_db),
) -> UserResponse:
    existing = await db.scalar(select(User).where(User.email == payload.email.lower(), User.id != user.id))
    if existing:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Email is already in use")
    user.email = payload.email.lower()
    user.display_name = payload.display_name.strip()
    await db.commit()
    await db.refresh(user)
    return UserResponse(id=user.id, email=user.email, display_name=user.display_name)


@app.post("/me/change-password")
async def change_password(
    payload: PasswordChangeRequest,
    user: User = Depends(require_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, bool]:
    if not verify_password(payload.current_password, user.password_hash):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Current password is incorrect")
    user.password_hash = hash_password(payload.new_password)
    await db.commit()
    return {"ok": True}


@app.get("/me/activity")
async def my_activity(
    user: User = Depends(require_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    owner = aliased(User)
    reservation_rows = (
        await db.execute(
            select(
                Reservation.item_id,
                Reservation.created_at,
                WishlistItem.title,
                WishlistItem.price_cents,
                WishlistItem.currency,
                Wishlist.title,
                Wishlist.public_slug,
                owner.display_name,
            )
            .join(WishlistItem, WishlistItem.id == Reservation.item_id)
            .join(Wishlist, Wishlist.id == WishlistItem.wishlist_id)
            .join(owner, owner.id == Wishlist.owner_id)
            .where(Reservation.user_id == user.id, Reservation.is_active.is_(True))
            .order_by(Reservation.created_at.desc())
        )
    ).all()

    contribution_rows = (
        await db.execute(
            select(
                Contribution.item_id,
                Contribution.amount_cents,
                Contribution.created_at,
                WishlistItem.title,
                WishlistItem.price_cents,
                WishlistItem.currency,
                Wishlist.title,
                Wishlist.public_slug,
                owner.display_name,
            )
            .join(WishlistItem, WishlistItem.id == Contribution.item_id)
            .join(Wishlist, Wishlist.id == WishlistItem.wishlist_id)
            .join(owner, owner.id == Wishlist.owner_id)
            .where(Contribution.user_id == user.id)
            .order_by(Contribution.created_at.desc())
        )
    ).all()

    contributed_item_ids = [row[0] for row in contribution_rows]
    totals, _ = await _contribution_stats(db, contributed_item_ids)
    contributors = await _contributors(db, contributed_item_ids)

    reservations = [
        {
            "item_id": str(item_id),
            "item_title": item_title,
            "price_cents": int(price_cents),
            "currency": currency,
            "wishlist_title": wishlist_title,
            "public_slug": public_slug,
            "wishlist_owner_name": owner_name,
            "reserved_at": reserved_at.isoformat(),
        }
        for item_id, reserved_at, item_title, price_cents, currency, wishlist_title, public_slug, owner_name in reservation_rows
    ]
    contributions = [
        {
            "item_id": str(item_id),
            "item_title": item_title,
            "my_amount_cents": int(my_amount),
            "total_contributed_cents": totals.get(item_id, 0),
            "price_cents": int(price_cents),
            "currency": currency,
            "wishlist_title": wishlist_title,
            "public_slug": public_slug,
            "wishlist_owner_name": owner_name,
            "contributed_at": contributed_at.isoformat(),
            "participants": contributors.get(item_id, []),
        }
        for item_id, my_amount, contributed_at, item_title, price_cents, currency, wishlist_title, public_slug, owner_name in contribution_rows
    ]
    return {"reservations": reservations, "contributions": contributions}


@app.get("/wishlists/mine")
async def list_my_wishlists(
    user: User = Depends(require_user),
    db: AsyncSession = Depends(get_db),
) -> list[dict[str, Any]]:
    wishlists = (await db.scalars(select(Wishlist).where(Wishlist.owner_id == user.id).order_by(Wishlist.created_at.desc()))).all()
    return [
        {
            "id": str(w.id),
            "title": w.title,
            "occasion": w.occasion,
            "event_date": w.event_date.isoformat() if w.event_date else None,
            "description": w.description,
            "public_slug": w.public_slug,
            "is_public": w.is_public,
            "is_locked": w.is_locked,
        }
        for w in wishlists
    ]


@app.post("/wishlists")
async def create_wishlist(
    payload: WishlistCreateRequest,
    user: User = Depends(require_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    wishlist = Wishlist(
        owner_id=user.id,
        title=payload.title.strip(),
        occasion=payload.occasion.strip(),
        event_date=payload.event_date,
        description=payload.description.strip(),
        is_public=payload.is_public,
        is_locked=False,
    )
    db.add(wishlist)
    await db.commit()
    await db.refresh(wishlist)
    return await _wishlist_response(db, wishlist, owner_view=True)


@app.get("/wishlists/{wishlist_id}")
async def get_owned_wishlist(
    wishlist_id: UUID,
    user: User = Depends(require_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    wishlist = await db.scalar(select(Wishlist).where(Wishlist.id == wishlist_id))
    if wishlist is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Wishlist not found")
    require_owner(wishlist.owner_id, user)
    return await _wishlist_response(db, wishlist, owner_view=True)


@app.put("/wishlists/{wishlist_id}")
async def update_wishlist(
    wishlist_id: UUID,
    payload: WishlistUpdateRequest,
    user: User = Depends(require_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    wishlist = await db.scalar(select(Wishlist).where(Wishlist.id == wishlist_id))
    if wishlist is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Wishlist not found")
    require_owner(wishlist.owner_id, user)
    if wishlist.is_locked:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Wishlist is locked")
    wishlist.title = payload.title.strip()
    wishlist.occasion = payload.occasion.strip()
    wishlist.event_date = payload.event_date
    wishlist.description = payload.description.strip()
    wishlist.is_public = payload.is_public
    await db.commit()
    await hub.broadcast(wishlist.public_slug, "wishlist.updated", {"wishlist_id": str(wishlist.id)})
    return await _wishlist_response(db, wishlist, owner_view=True)


@app.post("/wishlists/{wishlist_id}/lock")
async def lock_wishlist(
    wishlist_id: UUID,
    user: User = Depends(require_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    wishlist = await db.scalar(select(Wishlist).where(Wishlist.id == wishlist_id))
    if wishlist is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Wishlist not found")
    require_owner(wishlist.owner_id, user)
    wishlist.is_locked = not wishlist.is_locked
    await db.commit()
    await hub.broadcast(wishlist.public_slug, "wishlist.locked", {"wishlist_id": str(wishlist.id), "is_locked": wishlist.is_locked})
    return {"ok": True, "is_locked": wishlist.is_locked}


@app.post("/wishlists/{wishlist_id}/items")
async def create_item(
    wishlist_id: UUID,
    payload: WishlistItemCreateRequest,
    user: User = Depends(require_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    wishlist = await db.scalar(select(Wishlist).where(Wishlist.id == wishlist_id))
    if wishlist is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Wishlist not found")
    require_owner(wishlist.owner_id, user)
    if wishlist.is_locked:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Wishlist is locked")
    item = WishlistItem(
        wishlist_id=wishlist.id,
        title=payload.title.strip(),
        product_url=str(payload.product_url),
        image_url=str(payload.image_url),
        price_cents=payload.price_cents,
        currency=payload.currency.upper(),
        allow_group_gift=payload.allow_group_gift,
        min_contribution_cents=payload.min_contribution_cents,
    )
    db.add(item)
    await db.commit()
    await hub.broadcast(wishlist.public_slug, "item.created", {"wishlist_id": str(wishlist.id), "item_id": str(item.id)})
    return {"item_id": str(item.id)}


@app.put("/items/{item_id}")
async def update_item(
    item_id: UUID,
    payload: WishlistItemUpdateRequest,
    user: User = Depends(require_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    item = await db.scalar(select(WishlistItem).where(WishlistItem.id == item_id))
    if item is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Item not found")
    wishlist = await db.scalar(select(Wishlist).where(Wishlist.id == item.wishlist_id))
    if wishlist is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Wishlist not found")
    require_owner(wishlist.owner_id, user)
    if wishlist.is_locked:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Wishlist is locked")

    active_reservation_count = (
        await db.scalar(
            select(func.count(Reservation.id)).where(Reservation.item_id == item.id, Reservation.is_active.is_(True))
        )
    ) or 0
    contribution_count = (
        await db.scalar(select(func.count(Contribution.id)).where(Contribution.item_id == item.id))
    ) or 0
    if active_reservation_count > 0 or contribution_count > 0:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Item cannot be edited after reservations or contributions",
        )

    item.title = payload.title.strip()
    item.product_url = str(payload.product_url)
    item.image_url = str(payload.image_url)
    item.price_cents = payload.price_cents
    item.currency = payload.currency.upper()
    item.allow_group_gift = payload.allow_group_gift
    item.min_contribution_cents = payload.min_contribution_cents
    await db.commit()
    await hub.broadcast(wishlist.public_slug, "item.updated", {"item_id": str(item.id)})
    return {"ok": True}


@app.delete("/items/{item_id}")
async def delete_item(
    item_id: UUID,
    user: User = Depends(require_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    item = await db.scalar(select(WishlistItem).where(WishlistItem.id == item_id))
    if item is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Item not found")
    wishlist = await db.scalar(select(Wishlist).where(Wishlist.id == item.wishlist_id))
    if wishlist is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Wishlist not found")
    require_owner(wishlist.owner_id, user)
    if wishlist.is_locked:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Wishlist is locked")
    contribution_count = (
        await db.scalar(select(func.count(Contribution.id)).where(Contribution.item_id == item.id))
    ) or 0
    reservation_count = (
        await db.scalar(select(func.count(Reservation.id)).where(Reservation.item_id == item.id))
    ) or 0
    if contribution_count > 0 or reservation_count > 0:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Cannot delete reserved or funded item")
    item.status = ItemStatus.deleted
    await db.commit()
    await hub.broadcast(wishlist.public_slug, "item.deleted", {"item_id": str(item.id)})
    return {"ok": True}


@app.get("/public/w/{slug}")
async def get_public_wishlist(
    slug: str,
    user: User | None = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    wishlist = await db.scalar(select(Wishlist).where(Wishlist.public_slug == slug))
    if wishlist is None or not wishlist.is_public or wishlist.is_locked:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Wishlist not found")
    owner_view = user is not None and wishlist.owner_id == user.id
    return await _wishlist_response(db, wishlist, owner_view=owner_view)


@app.post("/public/w/{slug}/items/{item_id}/reserve")
async def reserve_item(
    slug: str,
    item_id: UUID,
    payload: ReserveRequest,
    user: User | None = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    wishlist = await db.scalar(select(Wishlist).where(Wishlist.public_slug == slug))
    if wishlist is None or not wishlist.is_public:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Wishlist not found")
    if wishlist.is_locked:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Wishlist is completed")
    if user is not None and user.id == wishlist.owner_id:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Owner cannot reserve own gifts")

    item = await db.scalar(select(WishlistItem).where(WishlistItem.id == item_id, WishlistItem.wishlist_id == wishlist.id))
    if item is None or item.status != ItemStatus.active:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Item not found")
    if item.allow_group_gift:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Use contribution endpoint for this item")

    existing = await db.scalar(select(Reservation).where(Reservation.item_id == item.id, Reservation.is_active.is_(True)))
    if existing:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Item already reserved")

    actor_name = user.display_name if user else (payload.guest_name.strip() if payload.guest_name else "")
    if not actor_name:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Guest name is required")

    db.add(
        Reservation(
            item_id=item.id,
            user_id=user.id if user else None,
            guest_name=None if user else actor_name,
            note=payload.note,
            is_active=True,
        )
    )
    await db.commit()
    await hub.broadcast(slug, "item.reserved", {"item_id": str(item.id)})
    return {"ok": True}


@app.post("/public/w/{slug}/items/{item_id}/contribute")
async def contribute_item(
    slug: str,
    item_id: UUID,
    payload: ContributeRequest,
    user: User | None = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    wishlist = await db.scalar(select(Wishlist).where(Wishlist.public_slug == slug))
    if wishlist is None or not wishlist.is_public:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Wishlist not found")
    if wishlist.is_locked:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Wishlist is completed")
    if user is not None and user.id == wishlist.owner_id:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Owner cannot contribute")

    item = await db.scalar(select(WishlistItem).where(WishlistItem.id == item_id, WishlistItem.wishlist_id == wishlist.id))
    if item is None or item.status != ItemStatus.active:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Item not found")
    if not item.allow_group_gift:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Item does not support group gift")
    if payload.amount_cents < item.min_contribution_cents:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=f"Minimum contribution is {item.min_contribution_cents}")

    current_total = (
        await db.scalar(select(func.coalesce(func.sum(Contribution.amount_cents), 0)).where(Contribution.item_id == item.id))
    ) or 0
    if item.price_cents > 0 and current_total >= item.price_cents:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Funding target is already reached")

    actor_name = user.display_name if user else (payload.guest_name.strip() if payload.guest_name else "")
    if not actor_name:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Guest name is required")

    db.add(
        Contribution(
            item_id=item.id,
            user_id=user.id if user else None,
            guest_name=None if user else actor_name,
            amount_cents=payload.amount_cents,
        )
    )
    await db.commit()

    new_total = current_total + payload.amount_cents
    await hub.broadcast(
        slug,
        "item.contribution",
        {"item_id": str(item.id), "contributed_cents": int(new_total), "price_cents": item.price_cents},
    )
    return {"ok": True, "contributed_cents": int(new_total)}


@app.post("/utils/parse-product-url")
async def parse_product(payload: ProductParseRequest) -> dict[str, Any]:
    return await parse_product_url(str(payload.url))


@app.websocket("/ws/w/{slug}")
async def wishlist_socket(websocket: WebSocket, slug: str) -> None:
    await hub.connect(slug, websocket)
    try:
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        hub.disconnect(slug, websocket)
