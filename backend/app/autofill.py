import json
import re
from decimal import Decimal, InvalidOperation
from typing import Any

import httpx
from bs4 import BeautifulSoup

PRICE_RE = re.compile(r"^\d+([.,]\d+)?$")
BAD_TITLE_RE = re.compile(r"(captcha|antibot|cloudflare|ddos|attention required)", re.IGNORECASE)


def _normalize_price(raw: str | int | float | None) -> int | None:
    if raw is None:
        return None
    as_str = str(raw).strip().replace(" ", "")
    if not as_str:
        return None
    if not PRICE_RE.match(as_str):
        return None
    try:
        return int((Decimal(as_str.replace(",", ".")) * 100).quantize(Decimal("1")))
    except (InvalidOperation, ValueError):
        return None


def _pick(node: Any, *keys: str) -> Any:
    if not isinstance(node, dict):
        return None
    for key in keys:
        if key in node:
            return node[key]
    return None


def _extract_ldjson_price_and_image(soup: BeautifulSoup) -> tuple[int | None, str | None]:
    scripts = soup.select('script[type="application/ld+json"]')
    for script in scripts:
        raw = (script.string or script.get_text() or "").strip()
        if not raw:
            continue
        try:
            data = json.loads(raw)
        except json.JSONDecodeError:
            continue
        nodes = data if isinstance(data, list) else [data]
        for node in nodes:
            candidates: list[dict[str, Any]] = []
            if isinstance(node, dict):
                offers = _pick(node, "offers")
                if isinstance(offers, dict):
                    candidates.append(offers)
                if isinstance(offers, list):
                    candidates.extend([item for item in offers if isinstance(item, dict)])
                candidates.append(node)
            for candidate in candidates:
                price = _normalize_price(_pick(candidate, "price", "lowPrice", "highPrice"))
                if price is None:
                    continue
                image = _pick(node, "image")
                if isinstance(image, list):
                    image = image[0] if image else None
                if isinstance(image, dict):
                    image = _pick(image, "url")
                return price, image if isinstance(image, str) else None
    return None, None


async def parse_product_url(url: str) -> dict[str, str | int | None]:
    async with httpx.AsyncClient(timeout=10, follow_redirects=True) as client:
        response = await client.get(
            url,
            headers={
                "User-Agent": (
                    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
                    "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36"
                )
            },
        )
    soup = BeautifulSoup(response.text, "html.parser")

    def content(selector: str, attr: str = "content") -> str | None:
        tag = soup.select_one(selector)
        if tag is None:
            return None
        value = tag.get(attr)
        return value.strip() if isinstance(value, str) else None

    title = (
        content('meta[property="og:title"]')
        or content('meta[name="twitter:title"]')
        or content('meta[itemprop="name"]')
        or (soup.title.string.strip() if soup.title and soup.title.string else None)
    )
    if title and BAD_TITLE_RE.search(title):
        h1 = soup.select_one("h1")
        h1_text = h1.get_text(" ", strip=True) if h1 else None
        title = h1_text if h1_text and not BAD_TITLE_RE.search(h1_text) else None
    image = content('meta[property="og:image"]') or content('meta[name="twitter:image"]')
    price_cents = _normalize_price(
        content('meta[property="product:price:amount"]')
        or content('meta[property="og:price:amount"]')
        or content('meta[itemprop="price"]')
        or content('meta[name="price"]')
    )

    if price_cents is None:
        ldjson_price, ldjson_image = _extract_ldjson_price_and_image(soup)
        price_cents = ldjson_price
        if not image:
            image = ldjson_image

    return {"title": title, "image_url": image, "price_cents": price_cents}
