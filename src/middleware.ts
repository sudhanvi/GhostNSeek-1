
import { NextRequest, NextResponse } from 'next/server';

export async function middleware(req: NextRequest) {
    const idToken = req.cookies.get('idToken')?.value;

    if (!idToken) {
        // If no token is present, we will still allow the request to proceed.
        // The individual pages are responsible for handling unauthenticated users.
        return NextResponse.next();
    }
    
    // Clone the request headers and set the Authorization header.
    // This passes the user's auth token to the backend functions.
    const requestHeaders = new Headers(req.headers);
    requestHeaders.set('Authorization', `Bearer ${idToken}`);

    // Return the new response with the updated headers.
    return NextResponse.next({
        request: {
            headers: requestHeaders,
        },
    });
}

// This middleware will run on all paths that require server-side
// authentication to function correctly. This is mainly for page loads,
// not for server actions which should get the token passed directly.
export const config = {
    matcher: ['/', '/chat/:path*', '/clue/:path*', '/audio/:path*', '/nft/:path*'],
};
