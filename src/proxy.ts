import { NextResponse } from "next/server";
import { auth } from "@/app/api/auth/[...nextauth]/auth";

export default auth((request) => {
  if (!request.auth?.user) {
    return NextResponse.redirect(new URL("/", request.url));
  }
});

export const config = {
  matcher: ["/dashboard/:path*"],
};