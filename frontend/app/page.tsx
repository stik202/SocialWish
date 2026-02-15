import Link from "next/link";

export default function HomePage() {
  return (
    <main className="container stack">
      <section className="glass panel">
        <p className="muted" style={{ margin: 0 }}>
          SocialWish
        </p>
        <h1 className="title">Wishlist where gifts never duplicate</h1>
        <p className="muted" style={{ maxWidth: 700 }}>
          Create wishlists, share a public link, and let friends reserve gifts or split expensive items in real time.
        </p>
        <div className="row" style={{ marginTop: 12 }}>
          <Link href="/login" className="button">
            Start now
          </Link>
        </div>
      </section>
    </main>
  );
}
