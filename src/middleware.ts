import { withAuth } from "next-auth/middleware";
import { NextResponse } from "next/server";

export default withAuth(
  function middleware(req) {
    const { pathname } = req.nextUrl;
    const role = req.nextauth.token?.role;

    // Redirect to correct dashboard if authenticated user hits root
    if (pathname === "/") {
      if (role === "LANDLORD") {
        return NextResponse.redirect(new URL("/landlord/dashboard", req.url));
      }
      if (role === "TENANT") {
        return NextResponse.redirect(new URL("/tenant/dashboard", req.url));
      }
    }

    // Block tenants from landlord routes
    if (pathname.startsWith("/landlord") && role !== "LANDLORD") {
      return NextResponse.redirect(new URL("/tenant/dashboard", req.url));
    }

    // Block landlords from tenant routes
    if (pathname.startsWith("/tenant") && role !== "TENANT") {
      return NextResponse.redirect(new URL("/landlord/dashboard", req.url));
    }

    return NextResponse.next();
  },
  {
    callbacks: {
      // Only run middleware logic if the user has a valid token
      authorized: ({ token }) => !!token,
    },
  }
);

// Apply middleware to these routes only
export const config = {
  matcher: ["/", "/landlord/:path*", "/tenant/:path*"],
};
