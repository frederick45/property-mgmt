// Root "/" is handled entirely by middleware:
// - Authenticated landlord  → /landlord/dashboard
// - Authenticated tenant    → /tenant/dashboard
// - Unauthenticated         → /login
//
// This file is only rendered if middleware somehow passes through,
// so we render nothing.
export default function RootPage() {
  return null;
}
