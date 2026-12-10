import { HeadContent, Outlet, Scripts, createRootRoute, useRouterState } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { StoreFooter, StoreNav, StorePage } from "~/components/Storefront";

import appCss from "~/styles/app.css?url";

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "First Lady Creations" },
      { property: "og:image", content: "/logo-1.png" },
      { property: "og:image:alt", content: "First Lady Creations approved master logo" },
      { name: "robots", content: "noindex, nofollow" },
      { name: "theme-color", content: "#050505" },
    ],
    // Ad review refuses a site with no favicon, so every site starts with one.
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "icon", type: "image/png", href: "/favicon.png" },
    ],
  }),
  notFoundComponent: () => <StorePage title="Page not found"><a className="store-button" href="/collections">Browse the shop</a></StorePage>,
  component: RootComponent,
});

function RootComponent() {
  const admin = useRouterState({ select: (state) => state.location.pathname.startsWith("/admin/") });
  return (
    <RootDocument>
      <a className="store-skip" href="#page-content">Skip to content</a>
      {!admin && <StoreNav />}
      <div id="page-content" tabIndex={-1}><Outlet /></div>
      {!admin && <StoreFooter />}
    </RootDocument>
  );
}

function RootDocument({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}
