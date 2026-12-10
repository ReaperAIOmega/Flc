import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

export const instagramUrl = "https://www.instagram.com/firstladycreations_/";

export function pageMeta(title: string, description: string) {
  return [
    { title: `${title} — First Lady Creations` },
    { name: "description", content: description },
    { property: "og:title", content: `${title} — First Lady Creations` },
    { property: "og:description", content: description },
    { property: "og:type", content: "website" },
  ];
}

export function StorePage({ title, intro, children }: {
  title: string; intro?: string; children: ReactNode;
}) {
  return (
    <main className="store-page">
      <header className="store-heading">
        <h1>{title}</h1>
        {intro && <p>{intro}</p>}
      </header>
      {children}
    </main>
  );
}

export function StoreNav() {
  return (
    <header className="store-nav">
      <Link className="store-home" to="/" aria-label="FLC · First Lady Creations home">FLC</Link>
      <nav aria-label="Main navigation">
        <Link to="/collections" activeOptions={{ exact: true }}>Shop</Link>
        <Link to="/custom-order">Custom Orders</Link>
        <Link to="/event">Market</Link>
        <Link to="/about">About</Link>
        <Link to="/cart">Cart</Link>
      </nav>
    </header>
  );
}

export function StoreFooter() {
  return (
    <footer className="store-footer">
      <p>Art Without Limits</p>
      <nav aria-label="Customer information">
        <Link to="/contact">Contact</Link>
        <Link to="/faq">FAQ</Link>
        <Link to="/care">Care</Link>
        <Link to="/policies">Policies</Link>
        <a href={instagramUrl}>Instagram</a>
      </nav>
    </footer>
  );
}
